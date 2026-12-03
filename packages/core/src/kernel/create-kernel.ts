import type { WorkerMode } from "@zay/config";
import type { Hono, MiddlewareHandler } from "hono";
import type {
  IdempotencyRepository,
  LinkRegistry,
  LinkStore,
  OutboxRepository,
  RbacRepository,
  RemoteQueryEngine,
  WebhookRepository,
  WorkflowExecutionRepository,
  ZayDbClient,
} from "@zay/db";
import type {
  CacheStore,
  CronQueueAdapter,
  CronSchedulerLike,
  OutboxQueueAdapter,
  ProviderKind,
  RateLimitStore,
  ZayConfig,
} from "@zay/types";
import {
  createAdminAuth,
  createCustomerAuth,
  type ZayAuthInstance,
} from "../auth/better-auth.js";
import type { DurableEventBus, WebhookFetchFn } from "../events/durable-event-bus.js";
import type { ProviderRegistry } from "../providers/registry.js";
import { requirePermission, type ZayHonoEnv } from "../rbac/middleware.js";
import type { RbacService } from "../rbac/rbac-service.js";
import type { WorkflowEngine } from "../workflow/engine.js";
import type { buildCreateProductsWorkflow } from "../workflows/create-products.workflow.js";
import {
  createKernelContainer,
  type ZayCoreModules,
  type ZayCoreWorkflows,
} from "./container.js";
import { PluginLoader, type LoadedPluginSummary } from "./plugin-loader.js";
import { registerRemoteQueryAdapters } from "./remote-query-bootstrap.js";
import { createKernelApps, ZAY_KERNEL_VERSION } from "./router-bootstrap.js";

export type { ZayCoreModules, ZayCoreWorkflows } from "./container.js";

export interface ZayKernelOptions {
  dbClient?: ZayDbClient<Record<string, unknown>>;
  linkStore?: LinkStore;
  rbacRepo?: RbacRepository;
  silentNotifications?: boolean;
  authMiddleware?: MiddlewareHandler<ZayHonoEnv>;
  authBaseUrl?: string;
  webhookFetcher?: WebhookFetchFn;
  workerMode?: WorkerMode;
  outboxQueueAdapter?: OutboxQueueAdapter;
  cronAdapter?: CronQueueAdapter;
  rateLimitStore?: RateLimitStore;
  cacheStore?: CacheStore;
}

export interface ZayKernel {
  readonly config: ZayConfig;
  readonly app: Hono<ZayHonoEnv>;
  readonly storeApp: Hono<ZayHonoEnv>;
  readonly adminApp: Hono<ZayHonoEnv>;
  readonly adminAuth: ZayAuthInstance | null;
  readonly customerAuth: ZayAuthInstance | null;
  readonly providers: ProviderRegistry;
  readonly workflows: WorkflowEngine;
  readonly coreWorkflows: ZayCoreWorkflows;
  readonly createProductsWorkflow: ReturnType<typeof buildCreateProductsWorkflow>;
  readonly events: DurableEventBus;
  readonly cron: CronSchedulerLike;
  readonly workerMode: WorkerMode;
  readonly queueMode: string;
  readonly rbac: RbacService;
  readonly linkRegistry: LinkRegistry;
  readonly remoteQuery: RemoteQueryEngine;
  readonly modules: ZayCoreModules;
  readonly tables: Record<string, unknown>;
  readonly plugins: LoadedPluginSummary[];
  readonly idempotencyRepo: IdempotencyRepository;
  readonly workflowExecutionRepo: WorkflowExecutionRepository;
  readonly outboxRepo: OutboxRepository;
  readonly webhookRepo: WebhookRepository;
  healthCheck(): Promise<void>;
  start(): Promise<void>;
  shutdown(): Promise<void>;
}

export async function createZayKernel(
  config: ZayConfig = {},
  options: ZayKernelOptions = {},
): Promise<ZayKernel> {
  const container = createKernelContainer(config, {
    dbClient: options.dbClient,
    linkStore: options.linkStore,
    rbacRepo: options.rbacRepo,
    silentNotifications: options.silentNotifications,
    webhookFetcher: options.webhookFetcher,
    workerMode: options.workerMode,
    outboxQueueAdapter: options.outboxQueueAdapter,
    cronAdapter: options.cronAdapter,
    rateLimitStore: options.rateLimitStore,
    cacheStore: options.cacheStore,
  });

  registerRemoteQueryAdapters(container.remoteQuery, container.modules);

  const sendResetNotification = async (
    audience: "admin" | "storefront",
    payload: { user: { id: string; email: string; name?: string }; url: string; token: string },
  ) => {
    try {
      const notifier = container.providers.getNotificationByChannel("email");
      await notifier.send({
        to: payload.user.email,
        channel: "email",
        template:
          audience === "admin" ? "admin.password_reset" : "customer.password_reset",
        subject:
          audience === "admin"
            ? "Reset your Zay Admin password"
            : "Reset your account password",
        data: {
          name: payload.user.name ?? payload.user.email,
          url: payload.url,
          token: payload.token,
        },
      });
    } catch {
      // Never block password reset token generation on notification transport errors
    }
  };

  const adminAuth = options.dbClient
    ? createAdminAuth({
        dbClient: options.dbClient,
        baseUrl: options.authBaseUrl,
        trustedOrigins: config.server?.corsOrigins,
        onSendResetPassword: (payload) => sendResetNotification("admin", payload),
      })
    : null;

  const customerAuth = options.dbClient
    ? createCustomerAuth({
        dbClient: options.dbClient,
        baseUrl: options.authBaseUrl,
        trustedOrigins: config.server?.corsOrigins,
        onSendResetPassword: (payload) => sendResetNotification("storefront", payload),
      })
    : null;

  const { app, storeApp, adminApp } = createKernelApps({
    config,
    container,
    adminAuth,
    customerAuth,
    dbClient: options.dbClient,
    authMiddleware: options.authMiddleware,
  });

  const loader = new PluginLoader({
    coreVersion: ZAY_KERNEL_VERSION,
    storeApp,
    adminApp,
    providers: container.providers,
    workflows: container.workflows,
    events: container.events,
    cron: container.cron,
    rbac: container.rbac,
    linkRegistry: container.linkRegistry,
    remoteQuery: container.remoteQuery,
    mergedTables: container.tables,
    publicPluginConfig: container.publicPluginConfig,
    registerRuntimeAdapters: (adapters) => {
      if (adapters.outboxQueue) {
        container.events.setQueueAdapter(adapters.outboxQueue);
      }
      if (adapters.cronAdapter) {
        container.cron.setAdapter(adapters.cronAdapter);
      }
      if (adapters.rateLimitStore) {
        container.rateLimitStore = adapters.rateLimitStore;
      }
      if (adapters.cacheStore) {
        container.cacheStore = adapters.cacheStore;
      }
      if (adapters.mode) {
        container.queueMode = adapters.mode;
      }
      if (adapters.healthCheck) {
        container.runtimeHealthChecks.push(adapters.healthCheck);
      }
      if (adapters.shutdown) {
        container.runtimeShutdownHooks.push(adapters.shutdown);
      }
    },
  });

  // Auto-sync product mutations to the active SearchProvider
  const syncProductToSearch = async (productId: string) => {
    try {
      const product = await container.modules.product.retrieve(productId);
      if (!product) return;
      const searchProvider = container.providers.get("search");
      await searchProvider.indexDocuments("products", [
        {
          id: product.id,
          title: product.title,
          subtitle: product.subtitle ?? "",
          handle: product.handle,
          description: product.description ?? "",
          status: product.status,
          collectionId: product.collectionId ?? null,
          thumbnail: product.thumbnail ?? null,
        },
      ]);
    } catch {
      // Never block product mutations on search indexing errors
    }
  };

  container.events.subscribe("product.created", ({ productId }) =>
    syncProductToSearch(productId),
  );
  container.events.subscribe("product.updated", ({ productId }) =>
    syncProductToSearch(productId),
  );
  container.events.subscribe("product.deleted", async ({ productId }) => {
    try {
      await container.providers.get("search").deleteDocuments("products", [productId]);
    } catch {
      // Non-fatal
    }
  });

  const loadedPlugins = await loader.loadAll(config.plugins ?? []);

  // Hydrate persistent RBAC roles & permissions AFTER plugins have registered any custom permissions
  await container.rbac.hydrateFromStore();

  if (config.providers) {
    for (const [kind, providerId] of Object.entries(config.providers)) {
      if (providerId) {
        container.providers.setDefault(kind as ProviderKind, providerId);
      }
    }
  }

  adminApp.get(
    "/kernel/meta",
    requirePermission(container.rbac, "settings:read"),
    (c) =>
      c.json({
        framework: "zay",
        version: ZAY_KERNEL_VERSION,
        persistence: options.dbClient ? "postgres" : "memory",
        authEnabled: Boolean(adminAuth && customerAuth),
        distributed: {
          queueMode: container.queueMode,
          workerMode: container.workerMode,
        },
        plugins: loadedPlugins,
        providers: container.providers.list(),
        permissions: container.rbac.listPermissions(),
        roles: container.rbac.listRoles(),
        links: container.linkRegistry.list().map((l) => ({
          name: l.name,
          tableName: l.tableName,
          left: l.left,
          right: l.right,
        })),
        cronJobs: container.cron.list(),
      }),
  );

  app.route("/store", storeApp);
  app.route("/admin", adminApp);

  return {
    config,
    app,
    storeApp,
    adminApp,
    adminAuth,
    customerAuth,
    providers: container.providers,
    workflows: container.workflows,
    coreWorkflows: container.coreWorkflows,
    createProductsWorkflow: container.coreWorkflows.createProducts,
    events: container.events,
    cron: container.cron,
    workerMode: container.workerMode,
    get queueMode() {
      return container.queueMode;
    },
    rbac: container.rbac,
    linkRegistry: container.linkRegistry,
    remoteQuery: container.remoteQuery,
    modules: container.modules,
    tables: container.tables,
    plugins: loadedPlugins,
    idempotencyRepo: container.idempotencyRepo,
    workflowExecutionRepo: container.workflowExecutionRepo,
    outboxRepo: container.outboxRepo,
    webhookRepo: container.webhookRepo,
    async healthCheck() {
      for (const check of container.runtimeHealthChecks) {
        await check();
      }
    },
    async start() {
      await container.cron.start();
      container.events.startWorker();
      await container.events.emit("kernel.booted", {
        pluginCount: loadedPlugins.length,
      });
    },
    async shutdown() {
      await container.events.stopWorker();
      await container.cron.stopAll();
      for (const hook of container.runtimeShutdownHooks) {
        await hook().catch(() => {});
      }
      await loader.teardownAll();
    },
  };
}
