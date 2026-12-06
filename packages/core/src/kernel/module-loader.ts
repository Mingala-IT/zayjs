import { existsSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { isAbsolute, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { Hono } from "hono";
import {
  deriveModuleTablePrefix,
  ModuleRegistry,
  validateModuleConfig,
  validateModuleManifest,
  ZAY_MODULE_SDK_VERSION,
  type CronSchedulerLike,
  type LoadedModuleSummary,
  type ModuleAdminMetadata,
  type ModuleContext,
  type ModuleDependencies,
  type ModuleLinkDefinition,
  type ModuleMigrationEntry,
  type ModuleMigrationPlan,
  type ModuleServiceRegistryLike,
  type ZayModule,
  type ZayModuleDeclaration,
  type ZayModuleEntry,
} from "@zay/module-sdk";
import { satisfiesSemverRange } from "@zay/utils";
import type { LinkRegistry, RemoteQueryEngine, ZayDbClient } from "@zay/db";
import type { DurableEventBus } from "../events/durable-event-bus.js";
import type { ProviderRegistry } from "../providers/registry.js";
import type { ZayHonoEnv } from "../rbac/middleware.js";
import type { RbacService } from "../rbac/rbac-service.js";
import type { WorkflowEngine } from "../workflow/engine.js";

const DEFAULT_CORE_VERSION = "0.4.0";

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
  registeredServiceKeys: string[];
  registeredAdminCount: number;
}

function normalizeRoutePath(basePath: string): string {
  const trimmed = basePath.trim().replace(/^\/+|\/+$/g, "");
  return trimmed.length > 0 ? `/${trimmed}` : "/";
}

function normalizeDependencies(
  dependencies?: ModuleDependencies,
): Record<string, string> {
  if (!dependencies) return {};
  if (Array.isArray(dependencies)) {
    const out: Record<string, string> = {};
    for (const dep of dependencies) {
      out[dep] = "*";
    }
    return out;
  }
  return { ...dependencies };
}

function isModuleDeclaration(
  entry: ZayModuleEntry,
): entry is ZayModuleDeclaration {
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
  const candidates = [
    absBase,
    `${absBase}.ts`,
    `${absBase}.js`,
    `${absBase}.mjs`,
    `${absBase}.cjs`,
    resolve(absBase, "index.ts"),
    resolve(absBase, "index.js"),
    resolve(absBase, "index.mjs"),
    resolve(absBase, "src/index.ts"),
    resolve(absBase, "dist/index.js"),
  ];

  const req = createRequire(import.meta.url);
  for (const candidate of candidates) {
    if (existsSync(candidate) && statSync(candidate).isFile()) {
      try {
        return (await import(/* @vite-ignore */ candidate)) as Record<string, unknown>;
      } catch {
        try {
          return (await import(
            /* @vite-ignore */ pathToFileURL(candidate).href
          )) as Record<string, unknown>;
        } catch {
          try {
            return req(candidate) as Record<string, unknown>;
          } catch {
            // Try next candidate
          }
        }
      }
    }
  }

  return (await import(
    /* @vite-ignore */ pathToFileURL(absBase).href
  )) as Record<string, unknown>;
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
      const req = createRequire(pkgPath);
      const resolvedPath = req.resolve(specifier);
      return (await import(pathToFileURL(resolvedPath).href)) as Record<string, unknown>;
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

  let mod: Record<string, unknown>;
  try {
    mod = isLocalPathSpecifier(specifier)
      ? await importLocalModule(specifier, baseDir)
      : await importPackageModule(specifier, baseDir);
  } catch (err) {
    throw new Error(
      `Failed to resolve Zay module "${specifier}": ${
        err instanceof Error ? err.message : String(err)
      }`,
    );
  }

  const candidate = mod.default ?? mod.module ?? mod.createModule;
  if (typeof candidate === "function") {
    const resolved = await (
      candidate as (opts?: Record<string, unknown>) => unknown
    )(declaration.options ?? {});
    if (isZayModuleObject(resolved)) return resolved;
  } else if (isZayModuleObject(candidate)) {
    return candidate;
  }

  throw new Error(
    `Module "${specifier}" does not export a valid ZayModule or module factory`,
  );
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
        throw new Error(
          `Module "${name}" requires missing module dependency "${depName}"`,
        );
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

export function prepareModuleMigrationPlan(
  mod: ZayModule<unknown, any>,
): ModuleMigrationPlan {
  const tablePrefix =
    mod.database?.tablePrefix ??
    mod.manifest.tablePrefix ??
    deriveModuleTablePrefix(mod.manifest.name);
  const ownedTables = Object.keys(mod.database?.tables ?? {});
  const migrations = (mod.database?.migrations ?? []).map((m) => ({
    id: m.id,
    description: m.description,
    hasDownSql: Boolean(m.downSql && m.downSql.trim().length > 0),
  }));

  return {
    moduleName: mod.manifest.name,
    moduleVersion: mod.manifest.version,
    tablePrefix,
    ownedTables,
    migrations,
    autoRunAtStartup: false,
  };
}

export interface AppliedModuleMigrationRecord {
  moduleName: string;
  migrationId: string;
  appliedAt: string;
}

/**
 * Explicit, auditable module migration runner.
 * Never invoked automatically during normal server startup; operators run it
 * via CLI or migration tooling after reviewing `ModuleMigrationPlan`.
 */
export async function applyModuleMigrations(
  dbClient: ZayDbClient<Record<string, unknown>>,
  modules: ReadonlyArray<{
    moduleName: string;
    migrations: ReadonlyArray<ModuleMigrationEntry>;
  }>,
  options: { dryRun?: boolean } = {},
): Promise<{
  applied: AppliedModuleMigrationRecord[];
  skipped: Array<{ moduleName: string; migrationId: string }>;
}> {
  const applied: AppliedModuleMigrationRecord[] = [];
  const skipped: Array<{ moduleName: string; migrationId: string }> = [];

  await dbClient.pool.query(`
    CREATE TABLE IF NOT EXISTS zay_module_migrations (
      module_name TEXT NOT NULL,
      migration_id TEXT NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (module_name, migration_id)
    )
  `);

  const existing = await dbClient.pool.query(
    `SELECT module_name, migration_id FROM zay_module_migrations`,
  );
  const existingSet = new Set(
    (existing.rows as Array<{ module_name: string; migration_id: string }>).map(
      (r) => `${r.module_name}::${r.migration_id}`,
    ),
  );

  for (const mod of modules) {
    for (const mig of mod.migrations) {
      const key = `${mod.moduleName}::${mig.id}`;
      if (existingSet.has(key)) {
        skipped.push({ moduleName: mod.moduleName, migrationId: mig.id });
        continue;
      }

      if (!options.dryRun) {
        await dbClient.pool.query(mig.upSql);
        await dbClient.pool.query(
          `INSERT INTO zay_module_migrations (module_name, migration_id) VALUES ($1, $2)`,
          [mod.moduleName, mig.id],
        );
      }

      applied.push({
        moduleName: mod.moduleName,
        migrationId: mig.id,
        appliedAt: new Date().toISOString(),
      });
    }
  }

  return { applied, skipped };
}

export class ModuleLoader {
  private readonly loaded = new Map<string, ActiveModuleRecord>();
  private started = false;

  constructor(private readonly deps: ModuleLoaderDeps) {}

  private validateCompatibility(
    mod: ZayModule<Hono<ZayHonoEnv>, Record<string, unknown>>,
  ): void {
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

  private async resolveEntries(
    entries: ZayModuleEntry[],
  ): Promise<ResolvedModuleEntry[]> {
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
      const rawOptions = isModuleDeclaration(entry) ? entry.options ?? {} : {};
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
      // Roll back partially registered batch modules cleanly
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

  private async registerOne(
    item: ResolvedModuleEntry,
  ): Promise<LoadedModuleSummary> {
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

    const registeredTableKeys: string[] = [];
    const registeredServiceKeys: string[] = [];
    let registeredAdminCount = 0;

    const registerTables = (tables: Record<string, unknown>): void => {
      for (const [key, table] of Object.entries(tables)) {
        if (key in this.deps.mergedTables) {
          throw new Error(
            `Module "${manifest.name}" attempted to register colliding table "${key}"`,
          );
        }
        this.deps.mergedTables[key] = table;
        registeredTableKeys.push(key);
        summary.tableNames.push(key);
      }
    };

    const registerLinks = (links: ModuleLinkDefinition[]): void => {
      for (const link of links) {
        this.deps.linkRegistry.register(link);
        this.deps.mergedTables[link.tableName] = link.table;
        registeredTableKeys.push(link.tableName);
        summary.linkNames.push(link.tableName);
      }
    };

    const scopedServices: ModuleServiceRegistryLike = {
      register: (key, service) => {
        this.deps.moduleServices.register(key, service);
        registeredServiceKeys.push(key);
      },
      get: (key) => this.deps.moduleServices.get(key),
      has: (key) => this.deps.moduleServices.has(key),
      list: () => this.deps.moduleServices.list(),
    };

    const registerAdminExtension = (ext: ModuleAdminMetadata): void => {
      this.deps.adminExtensions.push(ext);
      registeredAdminCount++;
    };

    const ctx: ModuleContext<Hono<ZayHonoEnv>, Record<string, unknown>> = {
      moduleName: manifest.name,
      moduleVersion: manifest.version,
      distribution: manifest.distribution ?? "private",
      config: validatedConfig,
      services: scopedServices,
      coreServices: this.deps.coreServices,
      providers: this.deps.providers,
      workflows: this.deps.workflows,
      events: this.deps.events,
      cron: this.deps.cron,
      rbac: this.deps.rbac,
      remoteQuery: this.deps.remoteQuery,
      mountStoreRouter: (basePath, router) => {
        const normalized = normalizeRoutePath(basePath);
        this.deps.storeApp.route(normalized, router);
        summary.mountedStorePaths.push(`/store${normalized}`);
      },
      mountAdminRouter: (basePath, router) => {
        const normalized = normalizeRoutePath(basePath);
        this.deps.adminApp.route(normalized, router);
        summary.mountedAdminPaths.push(`/admin${normalized}`);
      },
      registerTables,
      registerLinks,
      registerPublicConfig: (namespace, data) => {
        const key = namespace.trim();
        if (!key) return;
        this.deps.publicPluginConfig[key] = {
          ...(this.deps.publicPluginConfig[key] ?? {}),
          ...data,
        };
      },
      registerAdminExtension,
    };

    const tempRecord: ActiveModuleRecord = {
      module: mod,
      ctx,
      summary,
      registeredTableKeys,
      registeredServiceKeys,
      registeredAdminCount,
    };
    this.loaded.set(manifest.name, tempRecord);

    try {
      if (mod.database?.tables) registerTables(mod.database.tables);
      if (mod.links) registerLinks(mod.links);
      if (mod.permissions) this.deps.rbac.registerPermissions(mod.permissions);
      if (mod.roles) {
        for (const role of mod.roles) {
          this.deps.rbac.registerRole(role);
        }
      }
      if (mod.admin) registerAdminExtension(mod.admin);

      await mod.register?.(ctx);
      tempRecord.registeredAdminCount = registeredAdminCount;
      this.deps.moduleRegistry.register(summary);
      return summary;
    } catch (err) {
      tempRecord.registeredAdminCount = registeredAdminCount;
      await this.rollbackRecord(manifest.name);
      throw err;
    }
  }

  async startAll(): Promise<void> {
    if (this.started) return;
    const startedRecords: ActiveModuleRecord[] = [];
    try {
      for (const rec of this.loaded.values()) {
        await rec.module.onStart?.(rec.ctx);
        startedRecords.push(rec);
      }
      this.started = true;
    } catch (err) {
      for (const rec of startedRecords.reverse()) {
        await Promise.resolve(rec.module.onShutdown?.(rec.ctx)).catch(() => {});
      }
      throw err;
    }
  }

  async healthCheckAll(): Promise<void> {
    for (const rec of this.loaded.values()) {
      await rec.module.onHealthCheck?.(rec.ctx);
    }
  }

  async teardownAll(): Promise<void> {
    const records = Array.from(this.loaded.values()).reverse();
    for (const rec of records) {
      await rec.module.onShutdown?.(rec.ctx);
    }
    this.started = false;
  }

  list(): LoadedModuleSummary[] {
    return this.deps.moduleRegistry.list();
  }
}
