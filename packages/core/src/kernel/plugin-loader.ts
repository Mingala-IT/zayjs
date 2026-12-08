import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { LinkRegistry, RemoteQueryEngine } from "@zay/db/internal";
import {
  type CronSchedulerLike,
  type EventSubscriber,
  type ModuleLinkDefinition,
  type PermissionString,
  type ProviderKind,
  type ProviderMap,
  type ProviderRegistryLike,
  type RuntimeAdaptersRegistration,
  type ZayEventMap,
  type ZayPlugin,
  type ZayPluginContext,
  type ZayPluginDeclaration,
  type ZayPluginEntry,
  zayPluginMetadataSchema,
} from "@zay/types";
import { satisfiesSemverRange } from "@zay/utils";
import type { Hono } from "hono";
import type { InMemoryEventBus } from "../events/event-bus.js";
import type { ProviderRegistry } from "../providers/registry.js";
import type { ZayHonoEnv } from "../rbac/middleware.js";
import type { RbacService } from "../rbac/rbac-service.js";
import type { WorkflowEngine } from "../workflow/engine.js";
import type { ExtensionLifecycleTracker } from "./lifecycle.js";
import { normalizeDependencies, normalizeRoutePath } from "./loader-utils.js";

const DEFAULT_CORE_VERSION = "0.1.0";

export interface LoadedPluginSummary {
  name: string;
  version: string;
  description?: string;
  capabilities: string[];
  dependencies: string[];
  mountedStorePaths: string[];
  mountedAdminPaths: string[];
  tableNames: string[];
  linkNames: string[];
}

export interface PluginLoaderDeps {
  coreVersion?: string;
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
  lifecycleTracker?: ExtensionLifecycleTracker;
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
      const workspaceRequire = createRequire(pkgPath);
      const resolvedPath = workspaceRequire.resolve(specifier);
      return (await import(pathToFileURL(resolvedPath).href)) as Record<string, unknown>;
    } catch {
      // Try next workspace candidate before falling back to direct ESM import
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

  let loadedModule: Record<string, unknown>;
  try {
    loadedModule = await importFromWorkspace(specifier);
  } catch (err) {
    throw new Error(
      `Failed to resolve Zay plugin "${specifier}": ${
        err instanceof Error ? err.message : String(err)
      }`,
    );
  }

  const exportedPlugin = loadedModule.default ?? loadedModule.plugin ?? loadedModule.createPlugin;
  if (typeof exportedPlugin === "function") {
    const resolved = await (exportedPlugin as (opts?: Record<string, unknown>) => unknown)(
      declaration.options ?? {},
    );
    if (isZayPluginObject(resolved)) return resolved;
  } else if (isZayPluginObject(exportedPlugin)) {
    return exportedPlugin;
  }

  throw new Error(
    `Module "${specifier}" does not export a valid Zay plugin or default plugin factory`,
  );
}

function orderPluginsByDependencies(
  plugins: ZayPlugin<Hono<ZayHonoEnv>>[],
  alreadyLoaded: Map<string, ZayPlugin<Hono<ZayHonoEnv>>>,
): ZayPlugin<Hono<ZayHonoEnv>>[] {
  const batchByName = new Map<string, ZayPlugin<Hono<ZayHonoEnv>>>();
  for (const plugin of plugins) {
    if (batchByName.has(plugin.name) || alreadyLoaded.has(plugin.name)) {
      throw new Error(`Duplicate Zay plugin detected: "${plugin.name}"`);
    }
    batchByName.set(plugin.name, plugin);
  }

  const availableVersions = new Map<string, string>();
  for (const [name, loadedPlugin] of alreadyLoaded.entries()) {
    availableVersions.set(name, loadedPlugin.version);
  }
  for (const [name, batchPlugin] of batchByName.entries()) {
    availableVersions.set(name, batchPlugin.version);
  }

  for (const plugin of plugins) {
    const requiredDependencies = normalizeDependencies(plugin.dependencies);
    for (const [depName, range] of Object.entries(requiredDependencies)) {
      const actualVersion = availableVersions.get(depName);
      if (actualVersion === undefined) {
        throw new Error(`Plugin "${plugin.name}" requires missing plugin dependency "${depName}"`);
      }
      if (range !== "*" && !satisfiesSemverRange(actualVersion, range)) {
        throw new Error(
          `Plugin "${plugin.name}" requires dependency "${depName}" (${range}), found "${actualVersion}"`,
        );
      }
    }
  }

  const visited = new Set<string>();
  const stack: string[] = [];
  const visiting = new Set<string>();
  const ordered: ZayPlugin<Hono<ZayHonoEnv>>[] = [];

  const visit = (plugin: ZayPlugin<Hono<ZayHonoEnv>>): void => {
    if (visited.has(plugin.name)) return;
    if (visiting.has(plugin.name)) {
      const cycleStart = stack.indexOf(plugin.name);
      const cycle = [...stack.slice(cycleStart), plugin.name];
      throw new Error(`Circular plugin dependency detected: ${cycle.join(" -> ")}`);
    }

    visiting.add(plugin.name);
    stack.push(plugin.name);

    const depNames = [
      ...Object.keys(normalizeDependencies(plugin.dependencies)),
      ...(plugin.optionalDependencies ?? []),
    ];
    for (const depName of depNames) {
      const batchDep = batchByName.get(depName);
      if (batchDep) {
        visit(batchDep);
      }
    }

    stack.pop();
    visiting.delete(plugin.name);
    visited.add(plugin.name);
    ordered.push(plugin);
  };

  for (const plugin of plugins) {
    visit(plugin);
  }

  return ordered;
}

interface PluginRollbackRecord {
  tables: Array<{ key: string; existed: boolean; previous: unknown }>;
  links: string[];
  permissions: PermissionString[];
  providers: Array<{
    kind: ProviderKind;
    id: string;
    existed: boolean;
    previous?: ProviderMap[ProviderKind];
    previousDefault?: string;
  }>;
  eventUnsubscribers: Array<() => void>;
  cronJobs: string[];
  publicConfig: Array<{
    namespace: string;
    existed: boolean;
    previous?: Record<string, unknown>;
  }>;
}

export class PluginLoader {
  private readonly loaded = new Map<string, ZayPlugin<Hono<ZayHonoEnv>>>();
  private readonly summaries: LoadedPluginSummary[] = [];
  private readonly rollbackRecords = new Map<string, PluginRollbackRecord>();

  constructor(private readonly deps: PluginLoaderDeps) {}

  private validatePluginContract(plugin: ZayPlugin<Hono<ZayHonoEnv>>): void {
    zayPluginMetadataSchema.parse({
      name: plugin.name,
      version: plugin.version,
      description: plugin.description,
      compatibility: plugin.compatibility,
      dependencies: plugin.dependencies,
      optionalDependencies: plugin.optionalDependencies,
      capabilities: plugin.capabilities,
    });

    const coreVersion = this.deps.coreVersion ?? DEFAULT_CORE_VERSION;
    if (
      plugin.compatibility?.core &&
      !satisfiesSemverRange(coreVersion, plugin.compatibility.core)
    ) {
      throw new Error(
        `Plugin "${plugin.name}" (${plugin.version}) requires @zay/core matching "${plugin.compatibility.core}", running "${coreVersion}"`,
      );
    }
  }

  async loadAll(plugins: ZayPluginEntry[]): Promise<LoadedPluginSummary[]> {
    const resolvedPlugins: ZayPlugin<Hono<ZayHonoEnv>>[] = [];
    for (const entry of plugins) {
      const resolved = isPluginDeclaration(entry)
        ? await resolvePluginDeclaration(entry)
        : (entry as ZayPlugin<Hono<ZayHonoEnv>>);
      this.validatePluginContract(resolved);
      resolvedPlugins.push(resolved);
    }

    const ordered = orderPluginsByDependencies(resolvedPlugins, this.loaded);
    const batchLoaded: string[] = [];
    try {
      for (const plugin of ordered) {
        await this.loadOne(plugin);
        batchLoaded.push(plugin.name);
      }
    } catch (err) {
      // Roll back any plugins loaded earlier in this batch in reverse order
      for (let i = batchLoaded.length - 1; i >= 0; i--) {
        const name = batchLoaded[i]!;
        const loadedPlugin = this.loaded.get(name);
        if (loadedPlugin?.teardown) {
          await Promise.resolve(loadedPlugin.teardown()).catch(() => {});
        }
        this.rollbackPluginResources(name);
        this.loaded.delete(name);
        const idx = this.summaries.findIndex((s) => s.name === name);
        if (idx >= 0) this.summaries.splice(idx, 1);
      }
      throw err;
    }
    return this.list();
  }

  private rollbackPluginResources(pluginName: string): void {
    const record = this.rollbackRecords.get(pluginName);
    if (!record) return;
    this.rollbackRecords.delete(pluginName);

    for (let i = record.cronJobs.length - 1; i >= 0; i--) {
      this.deps.cron.unschedule?.(record.cronJobs[i]!);
    }

    for (let i = record.eventUnsubscribers.length - 1; i >= 0; i--) {
      try {
        record.eventUnsubscribers[i]!();
      } catch {
        // Best-effort unsubscribe
      }
    }

    for (let i = record.publicConfig.length - 1; i >= 0; i--) {
      const configRecord = record.publicConfig[i]!;
      if (configRecord.existed && configRecord.previous !== undefined) {
        this.deps.publicPluginConfig[configRecord.namespace] = configRecord.previous;
      } else {
        delete this.deps.publicPluginConfig[configRecord.namespace];
      }
    }

    for (let i = record.providers.length - 1; i >= 0; i--) {
      const providerRecord = record.providers[i]!;
      if (providerRecord.existed && providerRecord.previous) {
        this.deps.providers.replace(providerRecord.kind, providerRecord.previous as never);
      } else {
        this.deps.providers.unregister(providerRecord.kind, providerRecord.id);
      }
      if (
        providerRecord.previousDefault &&
        this.deps.providers.has(providerRecord.kind, providerRecord.previousDefault)
      ) {
        this.deps.providers.setDefault(providerRecord.kind, providerRecord.previousDefault);
      }
    }

    for (let i = record.permissions.length - 1; i >= 0; i--) {
      this.deps.rbac.unregisterPermission(record.permissions[i]!);
    }

    for (let i = record.links.length - 1; i >= 0; i--) {
      this.deps.linkRegistry.unregister(record.links[i]!);
    }

    for (let i = record.tables.length - 1; i >= 0; i--) {
      const tableRecord = record.tables[i]!;
      if (tableRecord.existed) {
        this.deps.mergedTables[tableRecord.key] = tableRecord.previous;
      } else {
        delete this.deps.mergedTables[tableRecord.key];
      }
    }
  }

  async loadOne(plugin: ZayPlugin<Hono<ZayHonoEnv>>): Promise<LoadedPluginSummary> {
    this.validatePluginContract(plugin);

    if (this.loaded.has(plugin.name)) {
      throw new Error(`Duplicate Zay plugin detected: "${plugin.name}"`);
    }

    const requiredDependencies = normalizeDependencies(plugin.dependencies);
    for (const [depName, range] of Object.entries(requiredDependencies)) {
      const loadedDep = this.loaded.get(depName);
      if (!loadedDep) {
        throw new Error(
          `Plugin "${plugin.name}" requires plugin dependency "${depName}" to be loaded first`,
        );
      }
      if (range !== "*" && !satisfiesSemverRange(loadedDep.version, range)) {
        throw new Error(
          `Plugin "${plugin.name}" requires dependency "${depName}" (${range}), loaded "${loadedDep.version}"`,
        );
      }
    }

    const summary: LoadedPluginSummary = {
      name: plugin.name,
      version: plugin.version,
      description: plugin.description,
      capabilities: [...(plugin.capabilities ?? [])],
      dependencies: Object.keys(requiredDependencies),
      mountedStorePaths: [],
      mountedAdminPaths: [],
      tableNames: [],
      linkNames: [],
    };

    const rollback: PluginRollbackRecord = {
      tables: [],
      links: [],
      permissions: [],
      providers: [],
      eventUnsubscribers: [],
      cronJobs: [],
      publicConfig: [],
    };
    this.rollbackRecords.set(plugin.name, rollback);

    const registerTables = (tables: Record<string, unknown>): void => {
      for (const [key, table] of Object.entries(tables)) {
        rollback.tables.push({
          key,
          existed: Object.hasOwn(this.deps.mergedTables, key),
          previous: this.deps.mergedTables[key],
        });
        this.deps.mergedTables[key] = table;
        summary.tableNames.push(key);
      }
    };

    const registerLinks = (links: ModuleLinkDefinition[]): void => {
      for (const link of links) {
        this.deps.linkRegistry.register(link);
        rollback.links.push(link.tableName);
        rollback.tables.push({
          key: link.tableName,
          existed: Object.hasOwn(this.deps.mergedTables, link.tableName),
          previous: this.deps.mergedTables[link.tableName],
        });
        this.deps.mergedTables[link.tableName] = link.table;
        summary.linkNames.push(link.tableName);
      }
    };

    const trackedProviders: ProviderRegistryLike = {
      register: <K extends ProviderKind>(kind: K, provider: ProviderMap[K]) => {
        const previousDefault = this.deps.providers.getDefaultId(kind);
        this.deps.providers.register(kind, provider);
        rollback.providers.push({
          kind,
          id: provider.id,
          existed: false,
          previous: undefined,
          previousDefault,
        });
      },
      replace: <K extends ProviderKind>(kind: K, provider: ProviderMap[K]) => {
        const existed = this.deps.providers.has(kind, provider.id);
        const previousDefault = this.deps.providers.getDefaultId(kind);
        const previous = this.deps.providers.replace(kind, provider);
        rollback.providers.push({
          kind,
          id: provider.id,
          existed,
          previous,
          previousDefault,
        });
        return previous;
      },
      unregister: <K extends ProviderKind>(kind: K, id: string) =>
        this.deps.providers.unregister(kind, id),
      get: <K extends ProviderKind>(kind: K, id?: string) => this.deps.providers.get(kind, id),
      getNotificationByChannel: (channel: string) =>
        this.deps.providers.getNotificationByChannel(channel),
      setDefault: <K extends ProviderKind>(kind: K, id: string) =>
        this.deps.providers.setDefault(kind, id),
      list: () => this.deps.providers.list(),
      listWithDefaults: <K extends ProviderKind>(kind: K) =>
        this.deps.providers.listWithDefaults(kind),
      healthCheckAll: () => this.deps.providers.healthCheckAll(),
      shutdownAll: () => this.deps.providers.shutdownAll(),
    };

    const trackedEvents = {
      emit: this.deps.events.emit.bind(this.deps.events),
      subscribe: <K extends keyof ZayEventMap>(
        event: K,
        subscriber: EventSubscriber<ZayEventMap[K]>,
      ) => {
        const unsub = this.deps.events.subscribe(event, subscriber);
        rollback.eventUnsubscribers.push(unsub);
        return unsub;
      },
    };

    const trackedCron: CronSchedulerLike = {
      schedule: (name, pattern, handler) => {
        this.deps.cron.schedule(name, pattern, handler);
        rollback.cronJobs.push(name);
      },
      unschedule: (name) => this.deps.cron.unschedule?.(name) ?? false,
      trigger: (name) => this.deps.cron.trigger(name),
      list: () => this.deps.cron.list(),
      start: () => this.deps.cron.start(),
      stopAll: () => this.deps.cron.stopAll(),
    };

    try {
      if (plugin.tables) registerTables(plugin.tables);
      if (plugin.links) registerLinks(plugin.links);
      if (plugin.permissions) {
        this.deps.rbac.registerPermissions(plugin.permissions);
        for (const perm of plugin.permissions) {
          rollback.permissions.push(perm.key);
        }
      }
      if (plugin.roles) {
        for (const role of plugin.roles) {
          this.deps.rbac.registerRole(role);
        }
      }

      const ctx: ZayPluginContext<Hono<ZayHonoEnv>> = {
        pluginName: plugin.name,
        providers: trackedProviders,
        workflows: this.deps.workflows,
        events: trackedEvents,
        cron: trackedCron,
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
          const existed = Object.hasOwn(this.deps.publicPluginConfig, key);
          rollback.publicConfig.push({
            namespace: key,
            existed,
            previous: existed ? { ...this.deps.publicPluginConfig[key] } : undefined,
          });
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
    } catch (err) {
      this.rollbackPluginResources(plugin.name);
      throw err;
    }
  }

  list(): LoadedPluginSummary[] {
    return [...this.summaries];
  }

  async teardownAll(): Promise<void> {
    const plugins = Array.from(this.loaded.values()).reverse();
    const errors: string[] = [];
    for (const plugin of plugins) {
      if (plugin.teardown) {
        try {
          await plugin.teardown();
        } catch (err) {
          errors.push(`${plugin.name}: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
      this.rollbackPluginResources(plugin.name);
      this.loaded.delete(plugin.name);
    }
    this.summaries.length = 0;
    if (errors.length > 0) {
      throw new Error(`Plugin teardown errors: ${errors.join("; ")}`);
    }
  }
}
