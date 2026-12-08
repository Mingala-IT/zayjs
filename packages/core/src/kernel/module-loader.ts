import { createHash } from "node:crypto";
import { existsSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { isAbsolute, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { ZayDbClient, ZayQueryExecutor } from "@zay/db";
import type { LinkRegistry, RemoteQueryEngine } from "@zay/db/internal";
import {
  type CronSchedulerLike,
  deriveModuleTablePrefix,
  type EventBusLike,
  type LoadedModuleSummary,
  type ModuleAdminMetadata,
  type ModuleContext,
  type ModuleDatabaseAccess,
  type ModuleDatabaseTransaction,
  type ModuleLinkDefinition,
  type ModuleMigrationEntry,
  type ModuleMigrationPlan,
  type ModuleServiceRegistryLike,
  type PermissionDefinition,
  type PermissionString,
  type RoleDefinition,
  validateModuleConfig,
  validateModuleManifest,
  ZAY_MODULE_SDK_VERSION,
  type ZayModule,
  type ZayModuleDeclaration,
  type ZayModuleEntry,
} from "@zay/module-sdk";
import { satisfiesSemverRange } from "@zay/utils";
import { Hono } from "hono";
import type { DurableEventBus } from "../events/durable-event-bus.js";
import type { ProviderRegistry } from "../providers/registry.js";
import type { ZayHonoEnv } from "../rbac/middleware.js";
import {
  createScopedTableAccess,
  type ModuleDatabaseScope,
  validateModuleSqlScope,
} from "./module-db-guard.js";
import type { ModuleRegistry } from "./module-registry.js";
import type { RbacService } from "../rbac/rbac-service.js";
import type { WorkflowEngine } from "../workflow/engine.js";
import { normalizeDependencies, normalizeRoutePath } from "./loader-utils.js";

const DEFAULT_CORE_VERSION = "0.1.0";
const MIGRATION_ADVISORY_LOCK_ID = 74291834;

export class ModuleServiceRegistry implements ModuleServiceRegistryLike {
  private readonly services = new Map<string, unknown>();

  register<T = unknown>(key: string, service: T): void {
    const normalized = key.trim();
    if (!normalized) {
      throw new Error("Module service key cannot be empty");
    }
    if (this.services.has(normalized)) {
      throw new Error(`Duplicate module service key "${normalized}"`);
    }
    this.services.set(normalized, service);
  }

  unregister(key: string): void {
    this.services.delete(key);
  }

  get<T = unknown>(key: string): T {
    if (!this.services.has(key)) {
      throw new Error(`Module service "${key}" is not registered`);
    }
    return this.services.get(key) as T;
  }

  has(key: string): boolean {
    return this.services.has(key);
  }

  list(): string[] {
    return Array.from(this.services.keys());
  }
}

export interface ModuleLoaderDeps {
  coreVersion?: string;
  sdkVersion?: string;
  baseDir?: string;
  dbClient?: ZayDbClient<Record<string, unknown>>;
  storeApp: Hono<ZayHonoEnv>;
  adminApp: Hono<ZayHonoEnv>;
  providers: ProviderRegistry;
  workflows: WorkflowEngine;
  events: DurableEventBus;
  cron: CronSchedulerLike;
  rbac: RbacService;
  linkRegistry: LinkRegistry;
  remoteQuery: RemoteQueryEngine;
  coreServices: Record<string, unknown>;
  mergedTables: Record<string, unknown>;
  publicPluginConfig: Record<string, Record<string, unknown>>;
  moduleRegistry: ModuleRegistry;
  moduleServices: ModuleServiceRegistry;
  adminExtensions: ModuleAdminMetadata[];
}

interface ResolvedModuleEntry {
  module: ZayModule<Hono<ZayHonoEnv>, Record<string, unknown>>;
  rawOptions: Record<string, unknown>;
  validatedConfig: Record<string, unknown>;
}

interface ActiveModuleRecord {
  module: ZayModule<Hono<ZayHonoEnv>, Record<string, unknown>>;
  ctx: ModuleContext<Hono<ZayHonoEnv>, Record<string, unknown>>;
  summary: LoadedModuleSummary;
  registeredTableKeys: string[];
  registeredLinkNames: string[];
  registeredPermissionSnapshots: Array<{
    key: PermissionString;
    previous?: PermissionDefinition;
  }>;
  registeredRoleSnapshots: Array<{ id: string; previous?: RoleDefinition }>;
  registeredServiceKeys: string[];
  registeredStorePaths: string[];
  registeredAdminPaths: string[];
  registeredPublicConfigSnapshots: Array<{
    namespace: string;
    previous?: Record<string, unknown>;
  }>;
  registeredAdminCount: number;
  eventUnsubscribers: Array<() => void>;
  scheduledCronJobs: string[];
}

function isModuleDeclaration(entry: ZayModuleEntry): entry is ZayModuleDeclaration {
  return (
    typeof entry === "object" &&
    entry !== null &&
    "resolve" in entry &&
    typeof (entry as { resolve?: unknown }).resolve === "string"
  );
}

function isZayModuleObject(
  value: unknown,
): value is ZayModule<Hono<ZayHonoEnv>, Record<string, unknown>> {
  return (
    typeof value === "object" &&
    value !== null &&
    "manifest" in value &&
    typeof (value as { manifest?: unknown }).manifest === "object" &&
    (value as { manifest?: unknown }).manifest !== null
  );
}

function isLocalPathSpecifier(specifier: string): boolean {
  return (
    specifier.startsWith("./") ||
    specifier.startsWith("../") ||
    specifier.startsWith("file://") ||
    isAbsolute(specifier)
  );
}

async function importLocalModule(
  specifier: string,
  baseDir: string,
): Promise<Record<string, unknown>> {
  if (specifier.startsWith("file://")) {
    return (await import(/* @vite-ignore */ specifier)) as Record<string, unknown>;
  }

  const absBase = isAbsolute(specifier) ? specifier : resolve(baseDir, specifier);
  const isProd = process.env.NODE_ENV === "production";
  const jsCandidates = [
    absBase,
    resolve(absBase, "dist/index.js"),
    `${absBase}.js`,
    `${absBase}.mjs`,
    `${absBase}.cjs`,
    resolve(absBase, "index.js"),
    resolve(absBase, "index.mjs"),
  ];
  const tsCandidates = [
    `${absBase}.ts`,
    resolve(absBase, "index.ts"),
    resolve(absBase, "src/index.ts"),
  ];
  const candidates = isProd ? jsCandidates : [...jsCandidates, ...tsCandidates];

  const localRequire = createRequire(import.meta.url);
  let sawTsOnlyError: unknown = null;
  for (const candidatePath of candidates) {
    if (existsSync(candidatePath) && statSync(candidatePath).isFile()) {
      try {
        return (await import(/* @vite-ignore */ candidatePath)) as Record<string, unknown>;
      } catch (err) {
        try {
          return (await import(/* @vite-ignore */ pathToFileURL(candidatePath).href)) as Record<
            string,
            unknown
          >;
        } catch {
          try {
            return localRequire(candidatePath) as Record<string, unknown>;
          } catch (requireError) {
            if (candidatePath.endsWith(".ts")) {
              sawTsOnlyError = requireError ?? err;
            }
          }
        }
      }
    }
  }

  if (isProd && tsCandidates.some((c) => existsSync(c) && statSync(c).isFile())) {
    throw new Error(
      `Local module "${specifier}" only has TypeScript source files and cannot be loaded when NODE_ENV=production. Build it to dist/index.js first.`,
    );
  }

  if (sawTsOnlyError) {
    throw new Error(
      `Local TypeScript module "${specifier}" could not be executed in the current Node runtime. Build it to dist/index.js for production or run with a TypeScript loader (tsx). Cause: ${
        sawTsOnlyError instanceof Error ? sawTsOnlyError.message : String(sawTsOnlyError)
      }`,
    );
  }

  return (await import(/* @vite-ignore */ pathToFileURL(absBase).href)) as Record<string, unknown>;
}

async function importPackageModule(
  specifier: string,
  baseDir: string,
): Promise<Record<string, unknown>> {
  const pkgCandidates = [
    resolve(baseDir, "package.json"),
    resolve(process.cwd(), "package.json"),
    resolve(process.cwd(), "../../package.json"),
  ];

  for (const pkgPath of pkgCandidates) {
    if (!existsSync(pkgPath)) continue;
    try {
      const workspaceRequire = createRequire(pkgPath);
      const resolvedPath = workspaceRequire.resolve(specifier);
      return (await import(/* @vite-ignore */ resolvedPath)) as Record<string, unknown>;
    } catch {
      // Try next candidate
    }
  }

  return (await import(specifier)) as Record<string, unknown>;
}

async function resolveModuleDeclaration(
  declaration: ZayModuleDeclaration,
  baseDir: string,
): Promise<ZayModule<Hono<ZayHonoEnv>, Record<string, unknown>>> {
  const specifier = declaration.resolve.trim();
  if (!specifier) {
    throw new Error("Module declaration `resolve` specifier cannot be empty");
  }

  let loadedModule: Record<string, unknown>;
  try {
    loadedModule = isLocalPathSpecifier(specifier)
      ? await importLocalModule(specifier, baseDir)
      : await importPackageModule(specifier, baseDir);
  } catch (err) {
    throw new Error(
      `Failed to resolve Zay module "${specifier}": ${
        err instanceof Error ? err.message : String(err)
      }`,
    );
  }

  const exportedModule = loadedModule.default ?? loadedModule.module ?? loadedModule.createModule;
  if (typeof exportedModule === "function") {
    const resolved = await (exportedModule as (opts?: Record<string, unknown>) => unknown)(
      declaration.options ?? {},
    );
    if (isZayModuleObject(resolved)) return resolved;
  } else if (isZayModuleObject(exportedModule)) {
    return exportedModule;
  }

  throw new Error(`Module "${specifier}" does not export a valid ZayModule or module factory`);
}

function orderModulesByDependencies(
  entries: ResolvedModuleEntry[],
  alreadyLoaded: Map<string, ActiveModuleRecord>,
): ResolvedModuleEntry[] {
  const batchByName = new Map<string, ResolvedModuleEntry>();
  for (const entry of entries) {
    const name = entry.module.manifest.name;
    if (batchByName.has(name) || alreadyLoaded.has(name)) {
      throw new Error(`Duplicate Zay module detected: "${name}"`);
    }
    batchByName.set(name, entry);
  }

  const availableVersions = new Map<string, string>();
  for (const [name, rec] of alreadyLoaded.entries()) {
    availableVersions.set(name, rec.module.manifest.version);
  }
  for (const [name, entry] of batchByName.entries()) {
    availableVersions.set(name, entry.module.manifest.version);
  }

  for (const entry of entries) {
    const { name, dependencies } = entry.module.manifest;
    const reqDeps = normalizeDependencies(dependencies);
    for (const [depName, range] of Object.entries(reqDeps)) {
      const actualVersion = availableVersions.get(depName);
      if (actualVersion === undefined) {
        throw new Error(`Module "${name}" requires missing module dependency "${depName}"`);
      }
      if (range !== "*" && !satisfiesSemverRange(actualVersion, range)) {
        throw new Error(
          `Module "${name}" requires dependency "${depName}" (${range}), found "${actualVersion}"`,
        );
      }
    }
  }

  const visited = new Set<string>();
  const visiting = new Set<string>();
  const stack: string[] = [];
  const ordered: ResolvedModuleEntry[] = [];

  const visit = (entry: ResolvedModuleEntry): void => {
    const name = entry.module.manifest.name;
    if (visited.has(name)) return;
    if (visiting.has(name)) {
      const cycleStart = stack.indexOf(name);
      const cycle = [...stack.slice(cycleStart), name];
      throw new Error(`Circular module dependency detected: ${cycle.join(" -> ")}`);
    }

    visiting.add(name);
    stack.push(name);

    const depNames = [
      ...Object.keys(normalizeDependencies(entry.module.manifest.dependencies)),
      ...(entry.module.manifest.optionalDependencies ?? []),
    ];
    for (const depName of depNames) {
      const batchDep = batchByName.get(depName);
      if (batchDep) visit(batchDep);
    }

    stack.pop();
    visiting.delete(name);
    visited.add(name);
    ordered.push(entry);
  };

  for (const entry of entries) {
    visit(entry);
  }

  return ordered;
}

export function computeMigrationChecksum(upSql: string): string {
  return createHash("sha256").update(upSql.trim()).digest("hex");
}

export function validateModuleTableOwnership(
  moduleName: string,
  tablePrefix: string,
  tableKeys: readonly string[],
): void {
  for (const tableKey of tableKeys) {
    if (!tableKey.startsWith(tablePrefix)) {
      throw new Error(
        `Module "${moduleName}" declared table "${tableKey}" which does not match its owned tablePrefix "${tablePrefix}"`,
      );
    }
  }
}

export function prepareModuleMigrationPlan(
  moduleDefinition: Pick<ZayModule, "manifest" | "database">,
): ModuleMigrationPlan {
  const tablePrefix =
    moduleDefinition.database?.tablePrefix ??
    moduleDefinition.manifest.tablePrefix ??
    deriveModuleTablePrefix(moduleDefinition.manifest.name);
  const ownedTables = Object.keys(moduleDefinition.database?.tables ?? {});

  validateModuleTableOwnership(moduleDefinition.manifest.name, tablePrefix, ownedTables);

  const seenIds = new Set<string>();
  const migrations = (moduleDefinition.database?.migrations ?? []).map((migration) => {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(migration.id)) {
      throw new Error(
        `Module "${moduleDefinition.manifest.name}" has invalid migration ID "${migration.id}"`,
      );
    }
    if (seenIds.has(migration.id)) {
      throw new Error(
        `Module "${moduleDefinition.manifest.name}" has duplicate migration ID "${migration.id}"`,
      );
    }
    seenIds.add(migration.id);
    if (!migration.upSql?.trim()) {
      throw new Error(
        `Module "${moduleDefinition.manifest.name}" migration "${migration.id}" has empty upSql`,
      );
    }
    return {
      id: migration.id,
      description: migration.description,
      hasDownSql: Boolean(migration.downSql && migration.downSql.trim().length > 0),
    };
  });

  return {
    moduleName: moduleDefinition.manifest.name,
    moduleVersion: moduleDefinition.manifest.version,
    tablePrefix,
    ownedTables,
    migrations,
    autoRunAtStartup: false,
  };
}

export interface AppliedModuleMigrationRecord {
  moduleName: string;
  migrationId: string;
  checksum: string;
  appliedAt: string;
}

async function withDedicatedConnection<T>(
  pool: ZayQueryExecutor,
  fn: (conn: {
    query(sql: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
    exec?(sql: string): Promise<void>;
  }) => Promise<T>,
): Promise<T> {
  if (typeof pool.connect === "function") {
    const client = await pool.connect();
    try {
      return await fn(client);
    } finally {
      client.release();
    }
  }
  return fn(pool);
}

/**
 * Explicit, auditable module migration runner.
 * - Never invoked automatically during normal server startup.
 * - Uses a single dedicated database connection for advisory locking and execution.
 * - Fails closed if the advisory lock cannot be acquired.
 * - Wraps each migration + tracking insert in a transaction (`BEGIN`/`COMMIT`/`ROLLBACK`).
 * - Verifies SHA-256 checksums on already-applied migrations to detect tampering.
 * - Keeps `dryRun: true` strictly non-mutating (zero DDL or DML writes).
 */
export async function applyModuleMigrations(
  dbClient: ZayDbClient<Record<string, unknown>>,
  modules: ReadonlyArray<{
    moduleName: string;
    migrations: ReadonlyArray<ModuleMigrationEntry>;
  }>,
  options: { dryRun?: boolean } = {},
): Promise<{
  dryRun: boolean;
  applied: AppliedModuleMigrationRecord[];
  skipped: Array<{ moduleName: string; migrationId: string; checksum: string }>;
}> {
  const dryRun = Boolean(options.dryRun);
  const applied: AppliedModuleMigrationRecord[] = [];
  const skipped: Array<{ moduleName: string; migrationId: string; checksum: string }> = [];

  // Validate all migration entries upfront before touching the database
  for (const moduleEntry of modules) {
    const seen = new Set<string>();
    for (const migration of moduleEntry.migrations) {
      if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(migration.id)) {
        throw new Error(
          `Module "${moduleEntry.moduleName}" has invalid migration ID "${migration.id}"`,
        );
      }
      if (seen.has(migration.id)) {
        throw new Error(
          `Module "${moduleEntry.moduleName}" has duplicate migration ID "${migration.id}"`,
        );
      }
      seen.add(migration.id);
      if (!migration.upSql?.trim()) {
        throw new Error(
          `Module "${moduleEntry.moduleName}" migration "${migration.id}" has empty upSql`,
        );
      }
    }
  }

  return withDedicatedConnection(dbClient.pool, async (conn) => {
    let lockAcquired = false;
    if (!dryRun) {
      const lockRes = await conn.query(`SELECT pg_try_advisory_lock($1) AS acquired`, [
        MIGRATION_ADVISORY_LOCK_ID,
      ]);
      const acquired = Boolean((lockRes.rows[0] as { acquired?: boolean } | undefined)?.acquired);
      if (!acquired) {
        throw new Error(
          `Could not acquire module migration advisory lock (${MIGRATION_ADVISORY_LOCK_ID}); another migration is currently running`,
        );
      }
      lockAcquired = true;
    }

    try {
      let existingRows: Array<{
        module_name: string;
        migration_id: string;
        checksum?: string;
      }> = [];

      if (dryRun) {
        // Strictly non-mutating check: only query zay_module_migrations if it exists
        const regRes = await conn.query(`SELECT to_regclass('zay_module_migrations') AS tbl`);
        const row = regRes.rows[0] as { tbl?: string | null } | undefined;
        if (row?.tbl) {
          const existing = await conn.query(
            `SELECT module_name, migration_id, checksum FROM zay_module_migrations`,
          );
          existingRows = existing.rows as typeof existingRows;
        }
      } else {
        await conn.query(`
          CREATE TABLE IF NOT EXISTS zay_module_migrations (
            module_name TEXT NOT NULL,
            migration_id TEXT NOT NULL,
            checksum TEXT NOT NULL DEFAULT '',
            applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            PRIMARY KEY (module_name, migration_id)
          )
        `);
        await conn.query(
          `ALTER TABLE zay_module_migrations ADD COLUMN IF NOT EXISTS checksum TEXT NOT NULL DEFAULT ''`,
        );

        const existing = await conn.query(
          `SELECT module_name, migration_id, checksum FROM zay_module_migrations`,
        );
        existingRows = existing.rows as typeof existingRows;
      }

      const existingMap = new Map<string, string>();
      for (const row of existingRows) {
        existingMap.set(`${row.module_name}::${row.migration_id}`, row.checksum ?? "");
      }

      for (const mod of modules) {
        for (const mig of mod.migrations) {
          const key = `${mod.moduleName}::${mig.id}`;
          const checksum = computeMigrationChecksum(mig.upSql);

          if (existingMap.has(key)) {
            const recordedChecksum = existingMap.get(key) ?? "";
            if (recordedChecksum && recordedChecksum !== checksum) {
              throw new Error(
                `Migration checksum mismatch for "${mod.moduleName}" migration "${mig.id}": historical migration SQL was modified (expected ${recordedChecksum}, got ${checksum})`,
              );
            }
            skipped.push({
              moduleName: mod.moduleName,
              migrationId: mig.id,
              checksum,
            });
            continue;
          }

          if (!dryRun) {
            await conn.query("BEGIN");
            try {
              if (typeof conn.exec === "function") {
                await conn.exec(mig.upSql);
              } else {
                await conn.query(mig.upSql);
              }
              await conn.query(
                `INSERT INTO zay_module_migrations (module_name, migration_id, checksum) VALUES ($1, $2, $3)`,
                [mod.moduleName, mig.id, checksum],
              );
              await conn.query("COMMIT");
            } catch (err) {
              await conn.query("ROLLBACK").catch(() => {});
              throw err;
            }
          }

          applied.push({
            moduleName: mod.moduleName,
            migrationId: mig.id,
            checksum,
            appliedAt: new Date().toISOString(),
          });
        }
      }

      return { dryRun, applied, skipped };
    } finally {
      if (lockAcquired) {
        await conn
          .query(`SELECT pg_advisory_unlock($1)`, [MIGRATION_ADVISORY_LOCK_ID])
          .catch(() => {});
      }
    }
  });
}

export class ModuleLoader {
  private readonly loaded = new Map<string, ActiveModuleRecord>();
  private readonly storeRouters = new Map<string, Hono<ZayHonoEnv>>();
  private readonly adminRouters = new Map<string, Hono<ZayHonoEnv>>();
  private dispatchersAttached = false;
  private started = false;

  constructor(private readonly deps: ModuleLoaderDeps) {}

  private attachRouteDispatchers(): void {
    if (this.dispatchersAttached) return;
    this.dispatchersAttached = true;

    const attachDispatcher = (
      app: Hono<ZayHonoEnv>,
      routerMap: Map<string, Hono<ZayHonoEnv>>,
      mountPrefix: string,
    ) => {
      app.all("*", async (c, next) => {
        const rawPath = c.req.path;
        const reqPath =
          rawPath === mountPrefix || rawPath.startsWith(`${mountPrefix}/`)
            ? rawPath.slice(mountPrefix.length) || "/"
            : rawPath;
        for (const [basePath, router] of routerMap.entries()) {
          if (reqPath === basePath || reqPath.startsWith(`${basePath}/`)) {
            const subPath = reqPath.slice(basePath.length) || "/";
            const url = new URL(c.req.url);
            url.pathname = subPath;
            const subReq = new Request(url.toString(), c.req.raw);

            const bridge = new Hono<ZayHonoEnv>();
            bridge.use("*", async (subC, subNext) => {
              subC.set("principal", c.get("principal"));
              subC.set("authUser", c.get("authUser"));
              subC.set("apiKey", c.get("apiKey"));
              subC.set("requestId", c.get("requestId"));
              subC.set("scopedSalesChannelIds", c.get("scopedSalesChannelIds"));
              await subNext();
            });
            bridge.route("/", router);

            return bridge.fetch(subReq, c.env);
          }
        }
        return next();
      });
    };

    attachDispatcher(this.deps.storeApp, this.storeRouters, "/store");
    attachDispatcher(this.deps.adminApp, this.adminRouters, "/admin");
  }

  private createDatabaseAccess(
    moduleName: string,
    tablePrefix: string,
    ownedTables: string[],
    readAccess: string[] = [],
    trustLevel: "scoped" | "trusted" = "scoped",
  ): ModuleDatabaseAccess {
    const dbClient = this.deps.dbClient;
    const scope: ModuleDatabaseScope = {
      moduleName,
      tablePrefix,
      ownedTables: [...ownedTables],
      readAccess: [...readAccess],
      trustLevel,
    };

    const assertClient = (): ZayDbClient<Record<string, unknown>> => {
      if (!dbClient) {
        throw new Error(
          `Module "${moduleName}" attempted database access, but no dbClient is configured`,
        );
      }
      return dbClient;
    };

    const rootExecutor = {
      async query<TRow = Record<string, unknown>>(
        sql: string,
        params?: unknown[],
      ): Promise<{ rows: TRow[] }> {
        validateModuleSqlScope(sql, scope);
        const client = assertClient();
        const res = await client.pool.query(sql, params);
        return { rows: (res.rows ?? []) as TRow[] };
      },
    };

    return {
      tablePrefix,
      ownedTables: [...ownedTables],
      trustLevel,
      readAccess: [...readAccess],
      query: rootExecutor.query,
      table<TRow = Record<string, unknown>>(tableName: string) {
        return createScopedTableAccess<TRow>(rootExecutor, tableName, scope);
      },
      async transaction<T>(fn: (tx: ModuleDatabaseTransaction) => Promise<T>): Promise<T> {
        const client = assertClient();
        return withDedicatedConnection(client.pool, async (conn) => {
          await conn.query("BEGIN");
          try {
            const txExecutor = {
              async query<TRow = Record<string, unknown>>(
                sql: string,
                params?: unknown[],
              ): Promise<{ rows: TRow[] }> {
                validateModuleSqlScope(sql, scope);
                const res = await conn.query(sql, params);
                return { rows: (res.rows ?? []) as TRow[] };
              },
            };
            const tx: ModuleDatabaseTransaction = {
              query: txExecutor.query,
              table<TRow = Record<string, unknown>>(tableName: string) {
                return createScopedTableAccess<TRow>(txExecutor, tableName, scope);
              },
            };
            const result = await fn(tx);
            await conn.query("COMMIT");
            return result;
          } catch (err) {
            await conn.query("ROLLBACK").catch(() => {});
            throw err;
          }
        });
      },
    };
  }

  private validateCompatibility(mod: ZayModule<Hono<ZayHonoEnv>, Record<string, unknown>>): void {
    const coreVersion = this.deps.coreVersion ?? DEFAULT_CORE_VERSION;
    if (
      mod.manifest.compatibility?.core &&
      !satisfiesSemverRange(coreVersion, mod.manifest.compatibility.core)
    ) {
      throw new Error(
        `Module "${mod.manifest.name}" (${mod.manifest.version}) requires @zay/core matching "${mod.manifest.compatibility.core}", running "${coreVersion}"`,
      );
    }

    const sdkVersion = this.deps.sdkVersion ?? ZAY_MODULE_SDK_VERSION;
    if (
      mod.manifest.compatibility?.sdk &&
      !satisfiesSemverRange(sdkVersion, mod.manifest.compatibility.sdk)
    ) {
      throw new Error(
        `Module "${mod.manifest.name}" (${mod.manifest.version}) requires @zay/module-sdk matching "${mod.manifest.compatibility.sdk}", running "${sdkVersion}"`,
      );
    }
  }

  private async resolveEntries(entries: ZayModuleEntry[]): Promise<ResolvedModuleEntry[]> {
    const baseDir = this.deps.baseDir ?? process.cwd();
    const resolvedList: ResolvedModuleEntry[] = [];

    for (const entry of entries) {
      const mod = isModuleDeclaration(entry)
        ? await resolveModuleDeclaration(entry, baseDir)
        : (entry as ZayModule<Hono<ZayHonoEnv>, Record<string, unknown>>);

      const normalizedManifest = validateModuleManifest(mod.manifest);
      const normalizedMod: ZayModule<Hono<ZayHonoEnv>, Record<string, unknown>> = {
        ...mod,
        manifest: normalizedManifest,
      };

      this.validateCompatibility(normalizedMod);
      const rawOptions = isModuleDeclaration(entry) ? (entry.options ?? {}) : {};
      const validatedConfig = validateModuleConfig(
        normalizedMod.configSchema,
        rawOptions,
        normalizedManifest.name,
      );

      resolvedList.push({
        module: normalizedMod,
        rawOptions,
        validatedConfig,
      });
    }

    return resolvedList;
  }

  async loadAll(entries: ZayModuleEntry[]): Promise<LoadedModuleSummary[]> {
    if (entries.length === 0) return this.list();

    this.attachRouteDispatchers();

    const resolved = await this.resolveEntries(entries);
    const ordered = orderModulesByDependencies(resolved, this.loaded);

    const batchLoadedNames: string[] = [];
    try {
      for (const item of ordered) {
        await this.registerOne(item);
        batchLoadedNames.push(item.module.manifest.name);
      }
      return this.list();
    } catch (err) {
      for (const name of batchLoadedNames.reverse()) {
        await this.rollbackRecord(name);
      }
      throw err;
    }
  }

  private async rollbackRecord(name: string): Promise<void> {
    const rec = this.loaded.get(name);
    if (!rec) return;

    try {
      await rec.module.onShutdown?.(rec.ctx);
    } catch {
      // Ignore shutdown errors during rollback
    }

    for (const unsub of rec.eventUnsubscribers) {
      try {
        unsub();
      } catch {
        // Ignore unsubscribe error
      }
    }
    for (const jobName of rec.scheduledCronJobs) {
      this.deps.cron.unschedule?.(jobName);
    }
    for (const storePath of rec.registeredStorePaths) {
      this.storeRouters.delete(storePath);
    }
    for (const adminPath of rec.registeredAdminPaths) {
      this.adminRouters.delete(adminPath);
    }
    for (const snap of rec.registeredPublicConfigSnapshots.reverse()) {
      if (snap.previous !== undefined) {
        this.deps.publicPluginConfig[snap.namespace] = snap.previous;
      } else {
        delete this.deps.publicPluginConfig[snap.namespace];
      }
    }
    for (const permSnap of rec.registeredPermissionSnapshots.reverse()) {
      if (permSnap.previous !== undefined) {
        this.deps.rbac.registerPermissions([permSnap.previous]);
      } else {
        this.deps.rbac.unregisterPermission(permSnap.key);
      }
    }
    for (const roleSnap of rec.registeredRoleSnapshots.reverse()) {
      if (roleSnap.previous !== undefined) {
        this.deps.rbac.registerRole(roleSnap.previous);
      } else {
        this.deps.rbac.deleteRole(roleSnap.id);
      }
    }
    for (const linkName of rec.registeredLinkNames) {
      this.deps.linkRegistry.unregister(linkName);
    }
    for (const tableKey of rec.registeredTableKeys) {
      delete this.deps.mergedTables[tableKey];
    }
    for (const svcKey of rec.registeredServiceKeys) {
      this.deps.moduleServices.unregister(svcKey);
    }
    if (rec.registeredAdminCount > 0) {
      this.deps.adminExtensions.splice(
        this.deps.adminExtensions.length - rec.registeredAdminCount,
        rec.registeredAdminCount,
      );
    }
    this.deps.moduleRegistry.unregister(name);
    this.loaded.delete(name);
  }

  private async registerOne(item: ResolvedModuleEntry): Promise<LoadedModuleSummary> {
    const { module: mod, validatedConfig } = item;
    const { manifest } = mod;

    const migrationPlan = prepareModuleMigrationPlan(mod);
    const summary: LoadedModuleSummary = {
      name: manifest.name,
      version: manifest.version,
      description: manifest.description,
      author: manifest.author,
      distribution: manifest.distribution ?? "private",
      capabilities: [...(manifest.capabilities ?? [])],
      dependencies: Object.keys(normalizeDependencies(manifest.dependencies)),
      mountedStorePaths: [],
      mountedAdminPaths: [],
      tableNames: [],
      linkNames: [],
      permissions: (mod.permissions ?? []).map((p) => p.key),
      migrationPlan,
      admin: mod.admin,
    };

    const tempRecord: ActiveModuleRecord = {
      module: mod,
      ctx: undefined as unknown as ModuleContext<Hono<ZayHonoEnv>, Record<string, unknown>>,
      summary,
      registeredTableKeys: [],
      registeredLinkNames: [],
      registeredPermissionSnapshots: [],
      registeredRoleSnapshots: [],
      registeredServiceKeys: [],
      registeredStorePaths: [],
      registeredAdminPaths: [],
      registeredPublicConfigSnapshots: [],
      registeredAdminCount: 0,
      eventUnsubscribers: [],
      scheduledCronJobs: [],
    };

    const registerTables = (tables: Record<string, unknown>): void => {
      validateModuleTableOwnership(manifest.name, migrationPlan.tablePrefix, Object.keys(tables));
      for (const [key, table] of Object.entries(tables)) {
        if (key in this.deps.mergedTables) {
          throw new Error(
            `Module "${manifest.name}" attempted to register colliding table "${key}"`,
          );
        }
        this.deps.mergedTables[key] = table;
        tempRecord.registeredTableKeys.push(key);
        summary.tableNames.push(key);
      }
    };

    const registerLinks = (links: ModuleLinkDefinition[]): void => {
      validateModuleTableOwnership(
        manifest.name,
        migrationPlan.tablePrefix,
        links.map((l) => l.tableName),
      );
      for (const link of links) {
        if (link.tableName in this.deps.mergedTables) {
          throw new Error(
            `Module "${manifest.name}" attempted to register colliding link table "${link.tableName}"`,
          );
        }
        this.deps.linkRegistry.register(link);
        this.deps.mergedTables[link.tableName] = link.table;
        tempRecord.registeredLinkNames.push(link.tableName);
        tempRecord.registeredTableKeys.push(link.tableName);
        summary.linkNames.push(link.tableName);
      }
    };

    const scopedServices: ModuleServiceRegistryLike = {
      register: (key, service) => {
        this.deps.moduleServices.register(key, service);
        tempRecord.registeredServiceKeys.push(key);
      },
      get: (key) => this.deps.moduleServices.get(key),
      has: (key) => this.deps.moduleServices.has(key),
      list: () => this.deps.moduleServices.list(),
    };

    const scopedEvents: EventBusLike = {
      subscribe: (event, handler) => {
        const unsub = this.deps.events.subscribe(event, handler);
        tempRecord.eventUnsubscribers.push(unsub);
        return unsub;
      },
      emit: (event, payload) => this.deps.events.emit(event, payload),
    };

    const scopedCron: CronSchedulerLike = {
      schedule: (name, expression, handler) => {
        this.deps.cron.schedule(name, expression, handler);
        tempRecord.scheduledCronJobs.push(name);
      },
      unschedule: (name) => this.deps.cron.unschedule?.(name) ?? false,
      trigger: (name) => this.deps.cron.trigger(name),
      list: () => this.deps.cron.list(),
      start: () => this.deps.cron.start(),
      stopAll: () => this.deps.cron.stopAll(),
    };

    const registerAdminExtension = (ext: ModuleAdminMetadata): void => {
      this.deps.adminExtensions.push(ext);
      tempRecord.registeredAdminCount++;
    };

    const dbAccess = this.createDatabaseAccess(
      manifest.name,
      migrationPlan.tablePrefix,
      migrationPlan.ownedTables,
      manifest.readAccess ?? [],
      manifest.trustLevel ?? "scoped",
    );

    const ctx: ModuleContext<Hono<ZayHonoEnv>, Record<string, unknown>> = {
      moduleName: manifest.name,
      moduleVersion: manifest.version,
      distribution: manifest.distribution ?? "private",
      config: validatedConfig,
      db: dbAccess,
      services: scopedServices,
      coreServices: this.deps.coreServices,
      providers: this.deps.providers,
      workflows: this.deps.workflows,
      events: scopedEvents,
      cron: scopedCron,
      rbac: this.deps.rbac,
      remoteQuery: this.deps.remoteQuery,
      mountStoreRouter: (basePath, router) => {
        const normalized = normalizeRoutePath(basePath);
        if (this.storeRouters.has(normalized)) {
          throw new Error(
            `Module "${manifest.name}" attempted to mount colliding store route "${normalized}"`,
          );
        }
        this.storeRouters.set(normalized, router);
        tempRecord.registeredStorePaths.push(normalized);
        summary.mountedStorePaths.push(`/store${normalized}`);
      },
      mountAdminRouter: (basePath, router) => {
        const normalized = normalizeRoutePath(basePath);
        if (this.adminRouters.has(normalized)) {
          throw new Error(
            `Module "${manifest.name}" attempted to mount colliding admin route "${normalized}"`,
          );
        }
        this.adminRouters.set(normalized, router);
        tempRecord.registeredAdminPaths.push(normalized);
        summary.mountedAdminPaths.push(`/admin${normalized}`);
      },
      registerTables,
      registerLinks,
      registerPublicConfig: (namespace, data) => {
        const key = namespace.trim();
        if (!key) return;
        const previous = this.deps.publicPluginConfig[key]
          ? { ...this.deps.publicPluginConfig[key] }
          : undefined;
        tempRecord.registeredPublicConfigSnapshots.push({
          namespace: key,
          previous,
        });
        this.deps.publicPluginConfig[key] = {
          ...(this.deps.publicPluginConfig[key] ?? {}),
          ...data,
        };
      },
      registerAdminExtension,
    };

    tempRecord.ctx = ctx;
    this.loaded.set(manifest.name, tempRecord);

    try {
      if (mod.database?.tables) registerTables(mod.database.tables);
      if (mod.links) registerLinks(mod.links);

      if (mod.permissions) {
        const existingPerms = new Map(this.deps.rbac.listPermissions().map((p) => [p.key, p]));
        for (const p of mod.permissions) {
          tempRecord.registeredPermissionSnapshots.push({
            key: p.key,
            previous: existingPerms.get(p.key),
          });
        }
        this.deps.rbac.registerPermissions(mod.permissions);
      }

      if (mod.roles) {
        const existingRoles = new Map(this.deps.rbac.listRoles().map((r) => [r.id, r]));
        for (const role of mod.roles) {
          tempRecord.registeredRoleSnapshots.push({
            id: role.id,
            previous: existingRoles.get(role.id),
          });
          this.deps.rbac.registerRole(role);
        }
      }

      if (mod.admin) registerAdminExtension(mod.admin);

      await mod.register?.(ctx);
      this.deps.moduleRegistry.register(summary);
      return summary;
    } catch (err) {
      await this.rollbackRecord(manifest.name);
      throw err;
    }
  }

  async startAll(): Promise<void> {
    if (this.started) return;
    const startedRecords: ActiveModuleRecord[] = [];
    for (const rec of this.loaded.values()) {
      try {
        await rec.module.onStart?.(rec.ctx);
        startedRecords.push(rec);
      } catch (err) {
        await Promise.resolve(rec.module.onShutdown?.(rec.ctx)).catch(() => {});
        for (const prior of startedRecords.reverse()) {
          await Promise.resolve(prior.module.onShutdown?.(prior.ctx)).catch(() => {});
        }
        throw err;
      }
    }
    this.started = true;
  }

  async healthCheckAll(): Promise<void> {
    for (const rec of this.loaded.values()) {
      await rec.module.onHealthCheck?.(rec.ctx);
    }
  }

  async teardownAll(): Promise<void> {
    const names = Array.from(this.loaded.keys()).reverse();
    for (const name of names) {
      await this.rollbackRecord(name);
    }
    this.started = false;
  }

  list(): LoadedModuleSummary[] {
    return this.deps.moduleRegistry.list();
  }
}
