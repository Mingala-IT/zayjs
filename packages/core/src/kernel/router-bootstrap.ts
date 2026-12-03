import { Hono, type MiddlewareHandler } from "hono";
import type { ZayDbClient } from "@zay/db";
import type { RbacPrincipal, ZayConfig } from "@zay/types";
import type { ZayAuthInstance } from "../auth/better-auth.js";
import {
  bodyLimitMiddleware,
  createIdempotencyMiddleware,
  createPublishableKeyMiddleware,
  createRateLimitMiddleware,
  createSecretKeyAuthMiddleware,
  requestContextMiddleware,
  securityHeadersMiddleware,
} from "../http/middleware/index.js";
import { buildOpenApiSpec } from "../http/openapi.js";
import { handleKernelError } from "../http/utils.js";
import {
  createCartStoreRouter,
  createShippingOptionsStoreRouter,
} from "../modules/cart/routes.js";
import {
  createCustomerAdminRouter,
  createCustomerStoreRouter,
} from "../modules/customer/routes.js";
import {
  createFulfillmentSetsAdminRouter,
  createShippingOptionsAdminRouter,
  createShippingProfilesAdminRouter,
} from "../modules/fulfillment/shipping-routes.js";
import {
  createInventoryAdminRouter,
  createReservationAdminRouter,
} from "../modules/inventory/routes.js";
import {
  createDraftOrdersAdminRouter,
  createOrderAdvancedRouter,
  createRefundReasonsAdminRouter,
  createReturnReasonsAdminRouter,
} from "../modules/order/order-ext-routes.js";
import {
  createOrderAdminRouter,
  createOrderStoreRouter,
} from "../modules/order/routes.js";
import {
  createApiKeysAdminRouter,
  createRbacAdminRouter,
  createStoreConfigStoreRouter,
  createStoreSettingsAdminRouter,
  createUploadsAdminRouter,
  createWorkflowExecutionsAdminRouter,
} from "../modules/platform/routes.js";
import { createPriceListAdminRouter } from "../modules/pricing/routes.js";
import {
  createProductExtensionsRouter,
  createProductTagsAdminRouter,
  createProductTypesAdminRouter,
} from "../modules/product/catalog-ext-routes.js";
import {
  createCategoriesAdminRouter,
  createCategoriesStoreRouter,
  createCollectionsAdminRouter,
  createCollectionsStoreRouter,
  createProductAdminRouter,
  createProductStoreRouter,
} from "../modules/product/routes.js";
import {
  createCampaignsAdminRouter,
  createPromotionRulesAdminRouter,
} from "../modules/promotion/campaign-routes.js";
import { createPromotionAdminRouter } from "../modules/promotion/routes.js";
import {
  createRegionAdminRouter,
  createRegionStoreRouter,
} from "../modules/region/routes.js";
import { createSalesChannelAdminRouter } from "../modules/sales-channel/routes.js";
import { createStockLocationAdminRouter } from "../modules/stock-location/routes.js";
import { createTaxAdminRouter } from "../modules/tax/routes.js";
import {
  createInviteAcceptRouter,
  createInvitesAdminRouter,
  createUsersAdminRouter,
} from "../modules/users/routes.js";
import {
  createOutboxAdminRouter,
  createWebhooksAdminRouter,
} from "../modules/webhooks/routes.js";
import type { ZayHonoEnv } from "../rbac/middleware.js";
import type { KernelContainer } from "./container.js";

export const ZAY_KERNEL_VERSION = "0.4.0";

export interface RouterBootstrapOptions {
  config: ZayConfig;
  container: KernelContainer;
  auth: ZayAuthInstance | null;
  dbClient?: ZayDbClient<Record<string, unknown>>;
  authMiddleware?: MiddlewareHandler<ZayHonoEnv>;
}

export function createKernelApps(opts: RouterBootstrapOptions): {
  app: Hono<ZayHonoEnv>;
  storeApp: Hono<ZayHonoEnv>;
  adminApp: Hono<ZayHonoEnv>;
} {
  const { config, container, auth, dbClient, authMiddleware } = opts;
  const { modules, workflows, coreWorkflows, providers, rbac, linkRegistry } = container;

  const app = new Hono<ZayHonoEnv>();
  const storeApp = new Hono<ZayHonoEnv>();
  const adminApp = new Hono<ZayHonoEnv>();

  app.onError(handleKernelError);
  storeApp.onError(handleKernelError);
  adminApp.onError(handleKernelError);

  // Global edge middleware: request context, structured logging, security headers, body limit
  app.use(
    "*",
    requestContextMiddleware({ logRequests: config.server?.logRequests ?? false }),
  );
  app.use("*", securityHeadersMiddleware);
  app.use("*", bodyLimitMiddleware(config.server?.maxBodyBytes ?? 2 * 1024 * 1024));

  // Rate limit authentication & checkout endpoints
  const rateLimitCfg = config.server?.rateLimit;
  const authRateLimiter = createRateLimitMiddleware({
    windowMs: rateLimitCfg?.windowMs ?? 60_000,
    maxRequests: rateLimitCfg?.maxRequests ?? 120,
    keyPrefix: "auth",
  });
  const checkoutRateLimiter = createRateLimitMiddleware({
    windowMs: rateLimitCfg?.windowMs ?? 60_000,
    maxRequests: rateLimitCfg?.maxRequests ?? 120,
    keyPrefix: "checkout",
  });

  app.use("/auth/*", authRateLimiter);
  storeApp.use("/carts/:id/complete", checkoutRateLimiter);

  // Session resolution
  app.use("*", async (c, next) => {
    c.set("principal", null);
    c.set("authUser", null);
    if (auth && !c.req.path.startsWith("/auth/")) {
      const sessionUser = await auth.resolveUser(c.req.raw.headers);
      if (sessionUser) {
        c.set("authUser", sessionUser);
        if (sessionUser.role && sessionUser.role !== "customer") {
          const assignedRoles = await container.rbacRepo
            .getUserRoleIds(sessionUser.id)
            .catch(() => []);
          c.set("principal", {
            id: sessionUser.id,
            email: sessionUser.email,
            roles: assignedRoles.length > 0 ? assignedRoles : [sessionUser.role],
          });
        }
      }
    }
    await next();
  });

  // Publishable API key scoping on /store/* and Secret API key auth on /admin/*
  storeApp.use(
    "*",
    createPublishableKeyMiddleware(modules.platform, linkRegistry, {
      required: config.server?.requirePublishableKey ?? false,
    }),
  );
  adminApp.use("*", createSecretKeyAuthMiddleware(modules.platform));

  if (authMiddleware) {
    adminApp.use("*", authMiddleware);
    storeApp.use("*", authMiddleware);
  }

  // Idempotency middleware (activates only when `Idempotency-Key` header is supplied)
  const idempotencyMiddleware = createIdempotencyMiddleware(container.idempotencyRepo);
  storeApp.use("*", idempotencyMiddleware);
  adminApp.use("*", idempotencyMiddleware);

  // Staff invite acceptance endpoint
  app.route("/auth", createInviteAcceptRouter(modules.users));

  if (auth) {
    app.on(["GET", "POST"], "/auth/*", (c) => auth.handler(c.req.raw));
  }

  // Liveness, readiness, and OpenAPI 3.1 contract
  app.get("/health", (c) =>
    c.json({
      status: "ok",
      framework: "zay",
      version: ZAY_KERNEL_VERSION,
      persistence: dbClient ? "postgres" : "memory",
      authEnabled: Boolean(auth),
      timestamp: new Date().toISOString(),
    }),
  );

  app.get("/health/ready", async (c) => {
    const started = Date.now();
    if (dbClient?.pool) {
      try {
        await dbClient.pool.query("SELECT 1");
        return c.json({
          status: "ready",
          framework: "zay",
          version: ZAY_KERNEL_VERSION,
          persistence: "postgres",
          db: { ok: true, latencyMs: Date.now() - started },
          timestamp: new Date().toISOString(),
        });
      } catch (err) {
        return c.json(
          {
            status: "not_ready",
            framework: "zay",
            version: ZAY_KERNEL_VERSION,
            persistence: "postgres",
            db: {
              ok: false,
              latencyMs: Date.now() - started,
              error: err instanceof Error ? err.message : String(err),
            },
            timestamp: new Date().toISOString(),
          },
          503,
        );
      }
    }
    return c.json({
      status: "ready",
      framework: "zay",
      version: ZAY_KERNEL_VERSION,
      persistence: "memory",
      db: { ok: true, latencyMs: 0 },
      timestamp: new Date().toISOString(),
    });
  });

  app.get("/openapi.json", (c) =>
    c.json(
      buildOpenApiSpec({
        version: ZAY_KERNEL_VERSION,
      }),
    ),
  );

  storeApp.get("/health", (c) =>
    c.json({
      status: "ok",
      scope: "store",
      providers: providers.list(),
    }),
  );

  // Mount Core Commerce Module routers
  const productRouteDeps = {
    productService: modules.product,
    pricingService: modules.pricing,
    regionService: modules.region,
    salesChannelService: modules.salesChannel,
    linkRegistry,
    workflows,
    createProductsWorkflow: coreWorkflows.createProducts,
    rbac,
  };

  const orderRouteDeps = {
    orderService: modules.order,
    paymentService: modules.payment,
    fulfillmentService: modules.fulfillment,
    linkRegistry,
    workflows,
    createFulfillmentWorkflow: coreWorkflows.createFulfillment,
    refundPaymentWorkflow: coreWorkflows.refundPayment,
    rbac,
  };

  storeApp.route("/store", createStoreConfigStoreRouter(modules.platform));
  storeApp.route("/regions", createRegionStoreRouter(modules.region));
  storeApp.route("/products", createProductStoreRouter(productRouteDeps));
  storeApp.route("/collections", createCollectionsStoreRouter(modules.product));
  storeApp.route("/product-categories", createCategoriesStoreRouter(modules.product));
  storeApp.route(
    "/shipping-options",
    createShippingOptionsStoreRouter(modules.region, providers, modules.shipping),
  );
  storeApp.route("/customers", createCustomerStoreRouter(modules.customer));
  storeApp.route(
    "/carts",
    createCartStoreRouter({
      cartService: modules.cart,
      paymentService: modules.payment,
      linkRegistry,
      workflows,
      completeCartWorkflow: coreWorkflows.completeCart,
    }),
  );
  storeApp.route("/orders", createOrderStoreRouter(orderRouteDeps));

  adminApp.route("/regions", createRegionAdminRouter(modules.region, rbac));
  adminApp.route(
    "/sales-channels",
    createSalesChannelAdminRouter(modules.salesChannel, linkRegistry, rbac),
  );
  adminApp.route("/products", createProductAdminRouter(productRouteDeps));
  adminApp.route(
    "/products",
    createProductExtensionsRouter({
      catalogExtRepo: container.catalogExtRepo,
      productService: modules.product,
      linkRegistry,
      workflows,
      createProductsWorkflow: coreWorkflows.createProducts,
      rbac,
    }),
  );
  adminApp.route(
    "/product-types",
    createProductTypesAdminRouter(container.catalogExtRepo, rbac),
  );
  adminApp.route(
    "/product-tags",
    createProductTagsAdminRouter(container.catalogExtRepo, rbac),
  );
  adminApp.route("/collections", createCollectionsAdminRouter(modules.product, rbac));
  adminApp.route(
    "/product-categories",
    createCategoriesAdminRouter(modules.product, rbac),
  );
  adminApp.route("/price-lists", createPriceListAdminRouter(modules.pricing, rbac));
  adminApp.route(
    "/stock-locations",
    createStockLocationAdminRouter(modules.stockLocation, linkRegistry, rbac),
  );
  adminApp.route(
    "/inventory-items",
    createInventoryAdminRouter(modules.inventory, rbac),
  );
  adminApp.route(
    "/reservations",
    createReservationAdminRouter(modules.inventory, rbac),
  );
  adminApp.route("/customers", createCustomerAdminRouter(modules.customer, rbac));
  adminApp.route("/promotions", createPromotionAdminRouter(modules.promotion, rbac));
  adminApp.route(
    "/promotions",
    createPromotionRulesAdminRouter(container.campaignRepo, rbac),
  );
  adminApp.route(
    "/campaigns",
    createCampaignsAdminRouter(container.campaignRepo, rbac),
  );
  adminApp.route("/orders", createOrderAdminRouter(orderRouteDeps));
  adminApp.route(
    "/orders",
    createOrderAdvancedRouter({
      orderExtRepo: container.orderExtRepo,
      orderService: modules.order,
      inventoryService: modules.inventory,
      linkRegistry,
      rbac,
    }),
  );
  adminApp.route(
    "/draft-orders",
    createDraftOrdersAdminRouter({
      orderExtRepo: container.orderExtRepo,
      orderService: modules.order,
      paymentService: modules.payment,
      linkRegistry,
      events: container.events,
      rbac,
    }),
  );
  adminApp.route(
    "/return-reasons",
    createReturnReasonsAdminRouter(container.orderExtRepo, rbac),
  );
  adminApp.route(
    "/refund-reasons",
    createRefundReasonsAdminRouter(container.orderExtRepo, rbac),
  );
  adminApp.route("/store", createStoreSettingsAdminRouter(modules.platform, rbac));
  adminApp.route(
    "/api-keys",
    createApiKeysAdminRouter(modules.platform, rbac, linkRegistry),
  );
  adminApp.route("/uploads", createUploadsAdminRouter(providers, rbac));
  adminApp.route("/rbac", createRbacAdminRouter(rbac));
  adminApp.route("/users", createUsersAdminRouter(modules.users, rbac));
  adminApp.route("/invites", createInvitesAdminRouter(modules.users, rbac));
  adminApp.route("/tax-regions", createTaxAdminRouter(modules.tax, rbac));
  adminApp.route(
    "/shipping-profiles",
    createShippingProfilesAdminRouter(modules.shipping, rbac),
  );
  adminApp.route(
    "/fulfillment-sets",
    createFulfillmentSetsAdminRouter(modules.shipping, rbac),
  );
  adminApp.route(
    "/shipping-options",
    createShippingOptionsAdminRouter(modules.shipping, rbac),
  );
  adminApp.route(
    "/workflows/executions",
    createWorkflowExecutionsAdminRouter(container.workflowExecutionRepo, rbac),
  );
  adminApp.route("/webhooks", createWebhooksAdminRouter(container.webhookRepo, rbac));
  adminApp.route(
    "/outbox",
    createOutboxAdminRouter(container.outboxRepo, container.events, rbac),
  );

  adminApp.get("/rbac/me", (c) => {
    const principal: RbacPrincipal | null = c.get("principal");
    if (!principal) {
      return c.json({ error: "UNAUTHORIZED", message: "Authentication required" }, 401);
    }
    return c.json({
      principal,
      permissions: rbac.resolvePermissions(principal),
      roles: rbac.listRoles(),
    });
  });

  return { app, storeApp, adminApp };
}
