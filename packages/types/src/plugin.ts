import { z } from "zod";
import type { CronSchedulerLike, EventBusLike } from "./events.js";
import type { ModuleLinkDefinition, RemoteQueryEngineLike } from "./links.js";
import type { ProviderKind, ProviderMap } from "./providers.js";
import type { PermissionDefinition, RbacServiceLike, RoleDefinition } from "./rbac.js";
import type { WorkflowEngineLike } from "./workflow.js";

export interface ProviderRegistryLike {
  register<K extends ProviderKind>(kind: K, provider: ProviderMap[K]): void;
  get<K extends ProviderKind>(kind: K, id?: string): ProviderMap[K];
  setDefault<K extends ProviderKind>(kind: K, id: string): void;
  list(): Record<ProviderKind, string[]>;
}

export interface ZayPluginContext<TRouter = unknown> {
  readonly pluginName: string;
  readonly providers: ProviderRegistryLike;
  readonly workflows: WorkflowEngineLike;
  readonly events: EventBusLike;
  readonly cron: CronSchedulerLike;
  readonly rbac: RbacServiceLike;
  readonly remoteQuery: RemoteQueryEngineLike;
  /** Mount a Hono sub-router under /store/<basePath> */
  mountStoreRouter(basePath: string, router: TRouter): void;
  /** Mount a Hono sub-router under /admin/<basePath> */
  mountAdminRouter(basePath: string, router: TRouter): void;
  /** Register Drizzle tables owned by this plugin */
  registerTables(tables: Record<string, unknown>): void;
  /** Register defineLink cross-module links */
  registerLinks(links: ModuleLinkDefinition[]): void;
}

export interface ZayPlugin<TRouter = unknown> {
  readonly name: string;
  readonly version: string;
  readonly description?: string;
  readonly tables?: Record<string, unknown>;
  readonly links?: ModuleLinkDefinition[];
  readonly permissions?: PermissionDefinition[];
  readonly roles?: RoleDefinition[];
  setup(ctx: ZayPluginContext<TRouter>): Promise<void> | void;
  teardown?(): Promise<void> | void;
}

export const zayPluginMetadataSchema = z.object({
  name: z.string().min(1, "Plugin name is required"),
  version: z.string().min(1, "Plugin version is required"),
  description: z.string().optional(),
});

export interface ZayProviderOptions {
  flatRateShippingAmount?: number;
  flatRateTaxRate?: number;
  localStorageDir?: string;
}

export interface ZayConfig {
  server?: {
    port?: number;
    corsOrigins?: string[];
    requirePublishableKey?: boolean;
    rateLimit?: {
      windowMs?: number;
      maxRequests?: number;
    };
    maxBodyBytes?: number;
    logRequests?: boolean;
  };
  database?: {
    url?: string;
  };
  providers?: Partial<Record<ProviderKind, string>>;
  providerOptions?: ZayProviderOptions;
  plugins?: ZayPlugin[];
}

export function definePlugin<TRouter = unknown>(
  plugin: ZayPlugin<TRouter>,
): ZayPlugin<TRouter> {
  zayPluginMetadataSchema.parse({
    name: plugin.name,
    version: plugin.version,
    description: plugin.description,
  });
  return plugin;
}

export function defineConfig(config: ZayConfig): ZayConfig {
  return config;
}
