import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { Hono } from "hono";
import {
  zayPluginMetadataSchema,
  type CronSchedulerLike,
  type ModuleLinkDefinition,
  type RuntimeAdaptersRegistration,
  type ZayPlugin,
  type ZayPluginContext,
  type ZayPluginDeclaration,
  type ZayPluginEntry,
} from "@zay/types";
import type { LinkRegistry, RemoteQueryEngine } from "@zay/db";
import type { InMemoryEventBus } from "../events/event-bus.js";
import type { ProviderRegistry } from "../providers/registry.js";
import type { ZayHonoEnv } from "../rbac/middleware.js";
import type { RbacService } from "../rbac/rbac-service.js";
import type { WorkflowEngine } from "../workflow/engine.js";

export interface LoadedPluginSummary {
  name: string;
  version: string;
  description?: string;
  mountedStorePaths: string[];
  mountedAdminPaths: string[];
  tableNames: string[];
  linkNames: string[];
}

export interface PluginLoaderDeps {
  storeApp: Hono<ZayHonoEnv>;
  adminApp: Hono<ZayHonoEnv>;
  providers: ProviderRegistry;
  workflows: WorkflowEngine;
  events: InMemoryEventBus;
  cron: CronSchedulerLike;
  rbac: RbacService;
  linkRegistry: LinkRegistry;
  remoteQuery: RemoteQueryEngine;
  mergedTables: Record<string, unknown>;
  publicPluginConfig: Record<string, Record<string, unknown>>;
  registerRuntimeAdapters?: (adapters: RuntimeAdaptersRegistration) => void;
}

function normalizeRoutePath(basePath: string): string {
  const trimmed = basePath.trim().replace(/^\/+|\/+$/g, "");
  return trimmed.length > 0 ? `/${trimmed}` : "/";
}

function isPluginDeclaration(entry: ZayPluginEntry): entry is ZayPluginDeclaration {
  return (
    typeof entry === "object" &&
    entry !== null &&
    "resolve" in entry &&
    typeof (entry as { resolve?: unknown }).resolve === "string"
  );
}

function isZayPluginObject(value: unknown): value is ZayPlugin<Hono<ZayHonoEnv>> {
  return (
    typeof value === "object" &&
    value !== null &&
    "name" in value &&
    "setup" in value &&
    typeof (value as { setup?: unknown }).setup === "function"
  );
}

async function importFromWorkspace(specifier: string): Promise<Record<string, unknown>> {
  const candidates = [
    resolve(process.cwd(), "package.json"),
    resolve(process.cwd(), "../../package.json"),
  ];

  for (const pkgPath of candidates) {
    if (!existsSync(pkgPath)) continue;
    try {
      const req = createRequire(pkgPath);
      const resolvedPath = req.resolve(specifier);
      return (await import(pathToFileURL(resolvedPath).href)) as Record<string, unknown>;
    } catch {
      // Try next candidate or fall back to direct ESM import
    }
  }

  return (await import(specifier)) as Record<string, unknown>;
}

async function resolvePluginDeclaration(
  declaration: ZayPluginDeclaration,
): Promise<ZayPlugin<Hono<ZayHonoEnv>>> {
  const specifier = declaration.resolve.trim();
  if (!specifier) {
    throw new Error("Plugin declaration `resolve` specifier cannot be empty");
  }

  let mod: Record<string, unknown>;
  try {
    mod = await importFromWorkspace(specifier);
  } catch (err) {
    throw new Error(
      `Failed to resolve Zay plugin "${specifier}": ${
        err instanceof Error ? err.message : String(err)
      }`,
    );
  }

  const candidate = mod.default ?? mod.plugin ?? mod.createPlugin;
  if (typeof candidate === "function") {
    const resolved = await (
      candidate as (opts?: Record<string, unknown>) => unknown
    )(declaration.options ?? {});
    if (isZayPluginObject(resolved)) return resolved;
  } else if (isZayPluginObject(candidate)) {
    return candidate;
  }

  throw new Error(
    `Module "${specifier}" does not export a valid Zay plugin or default plugin factory`,
  );
}

export class PluginLoader {
  private readonly loaded = new Map<string, ZayPlugin<Hono<ZayHonoEnv>>>();
  private readonly summaries: LoadedPluginSummary[] = [];

  constructor(private readonly deps: PluginLoaderDeps) {}

  async loadAll(plugins: ZayPluginEntry[]): Promise<LoadedPluginSummary[]> {
    for (const entry of plugins) {
      const resolved = isPluginDeclaration(entry)
        ? await resolvePluginDeclaration(entry)
        : (entry as ZayPlugin<Hono<ZayHonoEnv>>);
      await this.loadOne(resolved);
    }
    return this.list();
  }

  async loadOne(plugin: ZayPlugin<Hono<ZayHonoEnv>>): Promise<LoadedPluginSummary> {
    zayPluginMetadataSchema.parse({
      name: plugin.name,
      version: plugin.version,
      description: plugin.description,
    });

    if (this.loaded.has(plugin.name)) {
      throw new Error(`Duplicate Zay plugin detected: "${plugin.name}"`);
    }

    const summary: LoadedPluginSummary = {
      name: plugin.name,
      version: plugin.version,
      description: plugin.description,
      mountedStorePaths: [],
      mountedAdminPaths: [],
      tableNames: [],
      linkNames: [],
    };

    const registerTables = (tables: Record<string, unknown>): void => {
      for (const [key, table] of Object.entries(tables)) {
        this.deps.mergedTables[key] = table;
        summary.tableNames.push(key);
      }
    };

    const registerLinks = (links: ModuleLinkDefinition[]): void => {
      for (const link of links) {
        this.deps.linkRegistry.register(link);
        this.deps.mergedTables[link.tableName] = link.table;
        summary.linkNames.push(link.tableName);
      }
    };

    if (plugin.tables) registerTables(plugin.tables);
    if (plugin.links) registerLinks(plugin.links);
    if (plugin.permissions) this.deps.rbac.registerPermissions(plugin.permissions);
    if (plugin.roles) {
      for (const role of plugin.roles) {
        this.deps.rbac.registerRole(role);
      }
    }

    const ctx: ZayPluginContext<Hono<ZayHonoEnv>> = {
      pluginName: plugin.name,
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
      registerRuntimeAdapters: (adapters) => {
        this.deps.registerRuntimeAdapters?.(adapters);
      },
    };

    await plugin.setup(ctx);
    this.loaded.set(plugin.name, plugin);
    this.summaries.push(summary);
    return summary;
  }

  list(): LoadedPluginSummary[] {
    return [...this.summaries];
  }

  async teardownAll(): Promise<void> {
    const plugins = Array.from(this.loaded.values()).reverse();
    for (const plugin of plugins) {
      if (plugin.teardown) {
        await plugin.teardown();
      }
    }
  }
}
