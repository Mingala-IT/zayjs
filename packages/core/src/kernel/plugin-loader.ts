import type { Hono } from "hono";
import {
  zayPluginMetadataSchema,
  type ModuleLinkDefinition,
  type ZayPlugin,
  type ZayPluginContext,
} from "@zay/types";
import type { LinkRegistry, RemoteQueryEngine } from "@zay/db";
import type { CronScheduler } from "../cron/scheduler.js";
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
  cron: CronScheduler;
  rbac: RbacService;
  linkRegistry: LinkRegistry;
  remoteQuery: RemoteQueryEngine;
  mergedTables: Record<string, unknown>;
}

function normalizeRoutePath(basePath: string): string {
  const trimmed = basePath.trim().replace(/^\/+|\/+$/g, "");
  return trimmed.length > 0 ? `/${trimmed}` : "/";
}

export class PluginLoader {
  private readonly loaded = new Map<string, ZayPlugin<Hono<ZayHonoEnv>>>();
  private readonly summaries: LoadedPluginSummary[] = [];

  constructor(private readonly deps: PluginLoaderDeps) {}

  async loadAll(plugins: ZayPlugin[]): Promise<LoadedPluginSummary[]> {
    for (const rawPlugin of plugins) {
      await this.loadOne(rawPlugin as ZayPlugin<Hono<ZayHonoEnv>>);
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
