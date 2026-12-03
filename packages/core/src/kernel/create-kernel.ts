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
import type { ProviderKind, ZayConfig } from "@zay/types";
import {
  createAdminAuth,
  createCustomerAuth,
  type ZayAuthInstance,
} from "../auth/better-auth.js";
import type { CronScheduler } from "../cron/scheduler.js";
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
  authBaseURL?: string;
  webhookFetcher?: WebhookFetchFn;
}

export interface ZayKernel {
  readonly config: ZayConfig;
  readonly app: Hono<ZayHonoEnv>;
  readonly storeApp: Hono<ZayHonoEnv>;
  readonly adminApp: Hono<ZayHonoEnv>;
  readonly auth: ZayAuthInstance | null;
  readonly customerAuth: ZayAuthInstance | null;
  readonly providers: ProviderRegistry;
  readonly workflows: WorkflowEngine;
  readonly coreWorkflows: ZayCoreWorkflows;
  readonly createProductsWorkflow: ReturnType<typeof buildCreateProductsWorkflow>;
  readonly events: DurableEventBus;
  readonly cron: CronScheduler;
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
  });

  registerRemoteQueryAdapters(container.remoteQuery, container.modules);

  const sendResetNotification = async (
    audience: "admin" | "storefront",
    payload: { user: { id: string; email: string; name?: string }; url: string; token: string },
  ) => {
    try {
      const notifId = config.providers?.notification ?? "console";
      const notifier = container.providers.get("notification", notifId);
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
        baseURL: options.authBaseURL,
        trustedOrigins: config.server?.corsOrigins,
        onSendResetPassword: (payload) => sendResetNotification("admin", payload),
      })
    : null;

  const customerAuth = options.dbClient
    ? createCustomerAuth({
        dbClient: options.dbClient,
        baseURL: options.authBaseURL,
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
    auth: adminAuth,
    customerAuth,
    providers: container.providers,
    workflows: container.workflows,
    coreWorkflows: container.coreWorkflows,
    createProductsWorkflow: container.coreWorkflows.createProducts,
    events: container.events,
    cron: container.cron,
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
    async start() {
      container.cron.start();
      container.events.startPoller();
      await container.events.emit("kernel.booted", {
        pluginCount: loadedPlugins.length,
      });
    },
    async shutdown() {
      container.events.stopPoller();
      container.cron.stopAll();
      await loader.teardownAll();
    },
  };
}
