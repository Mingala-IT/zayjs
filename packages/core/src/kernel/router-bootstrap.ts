import { Hono, type MiddlewareHandler } from "hono";
import { z } from "zod";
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
import { handleKernelError, parseJsonBody, ZayHttpError } from "../http/utils.js";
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
  createInvitesAdminRouter,
  createUsersAdminRouter,
} from "../modules/users/routes.js";
import {
  createOutboxAdminRouter,
  createQueuesAdminRouter,
  createWebhooksAdminRouter,
} from "../modules/webhooks/routes.js";
import type { ZayHonoEnv } from "../rbac/middleware.js";
import type { KernelContainer } from "./container.js";

export const ZAY_KERNEL_VERSION = "0.4.0";

export interface RouterBootstrapOptions {
  config: ZayConfig;
  container: KernelContainer;
  adminAuth: ZayAuthInstance | null;
  customerAuth: ZayAuthInstance | null;
  dbClient?: ZayDbClient<Record<string, unknown>>;
  authMiddleware?: MiddlewareHandler<ZayHonoEnv>;
}

export function createKernelApps(opts: RouterBootstrapOptions): {
  app: Hono<ZayHonoEnv>;
  storeApp: Hono<ZayHonoEnv>;
  adminApp: Hono<ZayHonoEnv>;
} {
  const { config, container, adminAuth, customerAuth, dbClient, authMiddleware } = opts;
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
    store: () => container.rateLimitStore,
  });
  const checkoutRateLimiter = createRateLimitMiddleware({
    windowMs: rateLimitCfg?.windowMs ?? 60_000,
    maxRequests: rateLimitCfg?.maxRequests ?? 120,
    keyPrefix: "checkout",
    store: () => container.rateLimitStore,
  });

  app.use("/auth/*", authRateLimiter);
  storeApp.use("/carts/:id/complete", checkoutRateLimiter);

  async function resolveAdminRoles(
    userId: string,
    fallbackRole?: string | null,
  ): Promise<string[]> {
    const assigned = await container.rbacRepo.getUserRoleIds(userId).catch(() => []);
    if (assigned.length > 0) return assigned;
    if (fallbackRole && fallbackRole !== "customer") return [fallbackRole];
    return [];
  }

  function resolveRoleLabel(roles: string[]): string {
    const primaryId = roles[0];
    if (!primaryId) return "Operator";
    const found = rbac.listRoles().find((r) => r.id === primaryId);
    if (found) return found.name;
    return primaryId
      .split("_")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");
  }

  // Isolated session resolution per actor surface:
  // - /admin/* resolves ONLY adminAuth (zay_admin cookie -> principal)
  // - /store/* resolves ONLY customerAuth (zay_store cookie -> authUser)
  app.use("*", async (c, next) => {
    c.set("principal", null);
    c.set("authUser", null);
    await next();
  });

  adminApp.use("*", async (c, next) => {
    if (adminAuth) {
      const sessionUser = await adminAuth.resolveUser(c.req.raw.headers);
      if (sessionUser) {
        c.set("authUser", sessionUser);
        const roles = await resolveAdminRoles(sessionUser.id, sessionUser.role);
        if (roles.length > 0) {
          c.set("principal", {
            id: sessionUser.id,
            email: sessionUser.email,
            roles,
          });
        }
      }
    }
    await next();
  });

  storeApp.use("*", async (c, next) => {
    if (customerAuth) {
      const customerUser = await customerAuth.resolveUser(c.req.raw.headers);
      if (customerUser) {
        c.set("authUser", customerUser);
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

  // Staff invite inspection & acceptance (creates real Better Auth credentials when auth is active)
  const acceptInviteBodySchema = z.object({
    token: z.string().trim().min(1, "Invite token is required"),
    name: z.string().trim().min(1, "Full name is required"),
    password: z.string().min(8, "Password must be at least 8 characters"),
  });

  app.get("/auth/admin/invite/:token", async (c) => {
    const token = c.req.param("token").trim();
    const invite = await modules.users.findInviteByToken(token);
    if (!invite) {
      throw new ZayHttpError(404, "NOT_FOUND", "Invite link is invalid.");
    }
    if (invite.acceptedAt) {
      throw new ZayHttpError(410, "INVITE_USED", "This invite has already been accepted.");
    }
    if (new Date(invite.expiresAt).getTime() < Date.now()) {
      throw new ZayHttpError(410, "INVITE_EXPIRED", "This invite link has expired.");
    }
    return c.json({
      invite: {
        email: invite.email,
        roleId: invite.roleId,
        roleName: resolveRoleLabel([invite.roleId]),
        expiresAt: invite.expiresAt,
      },
    });
  });

  const handleAcceptInvite = async (c: Parameters<MiddlewareHandler<ZayHonoEnv>>[0]) => {
    const input = await parseJsonBody(c, acceptInviteBodySchema);
    const invite = await modules.users.findInviteByToken(input.token);
    if (!invite) {
      throw new ZayHttpError(400, "INVALID_INVITE", "Invalid invite token.");
    }
    if (invite.acceptedAt) {
      throw new ZayHttpError(400, "INVITE_USED", "Invite has already been accepted.");
    }
    if (new Date(invite.expiresAt).getTime() < Date.now()) {
      throw new ZayHttpError(400, "INVITE_EXPIRED", "Invite token has expired.");
    }

    if (!adminAuth) {
      const result = await modules.users.acceptInvite(input);
      return c.json(result, 201);
    }

    const reqUrl = new URL(c.req.url);
    const forwardHeaders = new Headers({ "Content-Type": "application/json" });
    const incomingOrigin = c.req.header("origin");
    if (incomingOrigin) forwardHeaders.set("origin", incomingOrigin);
    const incomingUa = c.req.header("user-agent");
    if (incomingUa) forwardHeaders.set("user-agent", incomingUa);

    const signUpReq = new Request(`${reqUrl.origin}/auth/admin/sign-up/email`, {
      method: "POST",
      headers: forwardHeaders,
      body: JSON.stringify({
        name: input.name,
        email: invite.email,
        password: input.password,
      }),
    });

    const signUpRes = await adminAuth.handler(signUpReq);
    const signUpBody = (await signUpRes.json().catch(() => ({}))) as {
      user?: { id: string; email: string; name?: string };
      message?: string;
    };

    if (!signUpRes.ok || !signUpBody.user?.id) {
      const errStatus =
        signUpRes.status === 409
          ? 409
          : signUpRes.status === 422
            ? 422
            : signUpRes.status >= 500
              ? 500
              : 400;
      throw new ZayHttpError(
        errStatus,
        "INVITE_ACCEPT_FAILED",
        signUpBody.message ?? "Could not create account for invited user.",
      );
    }

    const updatedUser = await modules.users.updateUserRoles(signUpBody.user.id, {
      roleIds: [invite.roleId],
    });
    const acceptedInvite =
      (await modules.users.markInviteAccepted(invite.id)) ?? invite;

    const roles = updatedUser?.roles ?? [invite.roleId];
    const permissions = rbac.resolvePermissions({
      id: signUpBody.user.id,
      email: signUpBody.user.email,
      roles,
    });

    const outHeaders = new Headers({ "Content-Type": "application/json" });
    const setCookies =
      typeof signUpRes.headers.getSetCookie === "function"
        ? signUpRes.headers.getSetCookie()
        : signUpRes.headers.get("set-cookie")
          ? [signUpRes.headers.get("set-cookie")!]
          : [];
    for (const cookie of setCookies) {
      outHeaders.append("set-cookie", cookie);
    }

    return new Response(
      JSON.stringify({
        user: { ...signUpBody.user, role: roles[0], roles },
        invite: acceptedInvite,
        roles,
        roleLabel: resolveRoleLabel(roles),
        permissions,
      }),
      { status: 201, headers: outHeaders },
    );
  };

  app.post("/auth/admin/accept-invite", handleAcceptInvite);
  app.post("/auth/accept-invite", handleAcceptInvite);

  // Admin auth status, first-admin setup bootstrap, and live RBAC session inspection
  const adminSetupSchema = z.object({
    name: z.string().trim().min(1, "Name is required"),
    email: z.string().trim().email("Enter a valid email"),
    password: z.string().min(8, "Password must be at least 8 characters"),
  });

  app.get("/auth/admin/status", async (c) => {
    const staff = await modules.users.listUsers();
    return c.json({
      hasAdmin: staff.length > 0,
      authEnabled: Boolean(adminAuth),
    });
  });

  app.get("/auth/admin/me", async (c) => {
    if (!adminAuth) {
      return c.json(
        { error: "AUTH_DISABLED", message: "Authentication is not enabled." },
        503,
      );
    }
    const sessionUser = await adminAuth.resolveUser(c.req.raw.headers);
    if (!sessionUser) {
      return c.json(
        { error: "UNAUTHORIZED", message: "Authentication required." },
        401,
      );
    }
    const roles = await resolveAdminRoles(sessionUser.id, sessionUser.role);
    if (roles.length === 0) {
      return c.json(
        { error: "FORBIDDEN", message: "This account does not have admin access." },
        403,
      );
    }
    const permissions = rbac.resolvePermissions({
      id: sessionUser.id,
      email: sessionUser.email,
      roles,
    });
    return c.json({
      user: { ...sessionUser, role: roles[0], roles },
      roles,
      roleLabel: resolveRoleLabel(roles),
      permissions,
    });
  });

  app.post("/auth/admin/setup", async (c) => {
    if (!adminAuth) {
      throw new ZayHttpError(
        503,
        "AUTH_DISABLED",
        "Authentication requires PostgreSQL persistence.",
      );
    }
    const existingStaff = await modules.users.listUsers();
    if (existingStaff.length > 0) {
      throw new ZayHttpError(
        403,
        "ADMIN_EXISTS",
        "An admin account already exists. Please sign in.",
      );
    }

    const input = await parseJsonBody(c, adminSetupSchema);
    const reqUrl = new URL(c.req.url);
    const forwardHeaders = new Headers({
      "Content-Type": "application/json",
    });
    const incomingOrigin = c.req.header("origin");
    if (incomingOrigin) forwardHeaders.set("origin", incomingOrigin);
    const incomingUa = c.req.header("user-agent");
    if (incomingUa) forwardHeaders.set("user-agent", incomingUa);

    const signUpReq = new Request(`${reqUrl.origin}/auth/admin/sign-up/email`, {
      method: "POST",
      headers: forwardHeaders,
      body: JSON.stringify({
        name: input.name,
        email: input.email,
        password: input.password,
      }),
    });

    const signUpRes = await adminAuth.handler(signUpReq);
    const signUpBody = (await signUpRes.json().catch(() => ({}))) as {
      user?: { id: string; email: string; name?: string };
      message?: string;
    };

    if (!signUpRes.ok || !signUpBody.user?.id) {
      const errStatus =
        signUpRes.status === 409
          ? 409
          : signUpRes.status === 422
            ? 422
            : signUpRes.status >= 500
              ? 500
              : 400;
      throw new ZayHttpError(
        errStatus,
        "SETUP_FAILED",
        signUpBody.message ?? "Could not create initial admin account.",
      );
    }

    await modules.users.updateUserRoles(signUpBody.user.id, {
      roleIds: ["super_admin"],
    });

    const roles = ["super_admin"];
    const permissions = rbac.resolvePermissions({
      id: signUpBody.user.id,
      email: signUpBody.user.email,
      roles,
    });

    const outHeaders = new Headers({ "Content-Type": "application/json" });
    const setCookies =
      typeof signUpRes.headers.getSetCookie === "function"
        ? signUpRes.headers.getSetCookie()
        : signUpRes.headers.get("set-cookie")
          ? [signUpRes.headers.get("set-cookie")!]
          : [];
    for (const cookie of setCookies) {
      outHeaders.append("set-cookie", cookie);
    }

    return new Response(
      JSON.stringify({
        user: { ...signUpBody.user, role: "super_admin", roles },
        roles,
        roleLabel: resolveRoleLabel(roles),
        permissions,
      }),
      { status: 201, headers: outHeaders },
    );
  });

  if (adminAuth) {
    app.on(["GET", "POST"], "/auth/admin/*", (c) => adminAuth.handler(c.req.raw));
  }
  if (customerAuth) {
    app.on(["GET", "POST"], "/auth/store/*", (c) => customerAuth.handler(c.req.raw));
  }

  // Liveness, readiness, and OpenAPI 3.1 contract
  app.get("/health", (c) =>
    c.json({
      status: "ok",
      framework: "zay",
      version: ZAY_KERNEL_VERSION,
      persistence: dbClient ? "postgres" : "memory",
      authEnabled: Boolean(adminAuth && customerAuth),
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
    shipFulfillmentWorkflow: coreWorkflows.shipFulfillment,
    refundPaymentWorkflow: coreWorkflows.refundPayment,
    rbac,
  };

  storeApp.route(
    "/store",
    createStoreConfigStoreRouter(modules.platform, container.publicPluginConfig),
  );
  storeApp.get("/payment-providers", (c) => {
    const items = providers.listWithDefaults("payment").map(({ id, isDefault }) => {
      const provider = providers.get("payment", id);
      return {
        id,
        displayName:
          provider.displayName ??
          (id === "manual" ? "Manual Payment (Pay on Delivery)" : id),
        isDefault,
      };
    });
    return c.json({ payment_providers: items, count: items.length });
  });
  storeApp.post("/carts/:id/payment-sessions", async (c) => {
    const cartId = c.req.param("id");
    const cart = await modules.cart.retrieve(cartId);
    if (!cart) {
      throw new ZayHttpError(404, "CART_NOT_FOUND", `Cart "${cartId}" not found`);
    }
    const body = (await c.req.json().catch(() => ({}))) as {
      providerId?: string;
      metadata?: Record<string, unknown>;
    };
    const provider = providers.get("payment", body.providerId);
    if (provider.initiateSession) {
      const session = await provider.initiateSession({
        cartId: cart.id,
        amount: cart.total,
        currencyCode: cart.currencyCode,
        email: cart.email,
        metadata: body.metadata,
      });
      return c.json({ payment_session: session }, 201);
    }
    return c.json(
      {
        payment_session: {
          sessionId: `ps_${cart.id}`,
          providerId: provider.id,
          status: "pending",
          data: {},
        },
      },
      201,
    );
  });
  storeApp.post("/webhooks/payments/:providerId", async (c) => {
    const providerId = c.req.param("providerId");
    const rawBody = await c.req.text();
    const headers: Record<string, string | undefined> = {};
    c.req.raw.headers.forEach((value, key) => {
      headers[key.toLowerCase()] = value;
    });

    const result = await modules.payment.reconcileWebhookEvent(
      providerId,
      rawBody,
      headers,
    );

    if (result.handled && result.paymentCollectionId && result.collection) {
      const { map } = await linkRegistry.findLinkedIds(
        "payment_collection",
        "order",
        [result.paymentCollectionId],
      );
      const orderIds = map.get(result.paymentCollectionId) ?? [];

      for (const orderId of orderIds) {
        const order = await modules.order.retrieve(orderId);
        if (!order) continue;

        if (result.event === "failed" || result.event === "canceled") {
          if (order.status !== "canceled") {
            await modules.order.updateStatuses(orderId, {
              status: "canceled",
              paymentStatus: result.collection.status,
            });
            await modules.order
              .addEvent(orderId, {
                type: "order.payment_failed",
                message: `Payment ${result.event} via ${providerId} webhook`,
                metadata: { paymentId: result.paymentId },
              })
              .catch(() => {});

            const resIds = Array.isArray(order.metadata?.reservationIds)
              ? (order.metadata.reservationIds as string[])
              : [];
            for (const resId of resIds) {
              await modules.inventory.deleteReservation(resId).catch(() => {});
            }

            await container.events.emit("order.payment_failed", {
              orderId,
              paymentId: result.paymentId,
              reason: `webhook:${result.event}`,
            });
          }
        } else {
          await modules.order.updateStatuses(orderId, {
            paymentStatus: result.collection.status,
          });
          if (result.event === "captured") {
            await modules.order
              .addEvent(orderId, {
                type: "payment.captured",
                message: `Payment captured via ${providerId} webhook`,
                metadata: { paymentId: result.paymentId },
              })
              .catch(() => {});
          }
        }
      }
    }

    return c.json({
      received: true,
      handled: result.handled,
      event: result.event ?? null,
      paymentId: result.paymentId ?? null,
      reason: result.reason ?? null,
    });
  });
  storeApp.get("/search", async (c) => {
    const q = c.req.query("q")?.trim() ?? "";
    const categoryId = c.req.query("category_id")?.trim() || undefined;
    const collectionId = c.req.query("collection_id")?.trim() || undefined;
    const rawLimit = Number(c.req.query("limit") ?? "20");
    const rawOffset = Number(c.req.query("offset") ?? "0");
    const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, rawLimit)) : 20;
    const offset = Number.isFinite(rawOffset) ? Math.max(0, rawOffset) : 0;

    const searchProvider = providers.get("search");
    const filters: Record<string, unknown> = {};
    if (collectionId) filters.collectionId = collectionId;
    if (categoryId) filters.categoryIds = categoryId;

    const result = await searchProvider.search("products", {
      q,
      filters,
      limit,
      offset,
    });
    return c.json({
      provider: searchProvider.id,
      ...result,
    });
  });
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
      fulfillmentService: modules.fulfillment,
      linkRegistry,
      events: container.events,
      workflows: container.workflows,
      coreWorkflows: container.coreWorkflows,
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
  adminApp.route(
    "/invites",
    createInvitesAdminRouter(
      modules.users,
      rbac,
      providers,
      config.providers?.notification ?? "console",
    ),
  );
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
    createWorkflowExecutionsAdminRouter(container.workflowExecutionRepo, rbac, workflows),
  );
  adminApp.route("/webhooks", createWebhooksAdminRouter(container.webhookRepo, rbac));
  adminApp.route(
    "/outbox",
    createOutboxAdminRouter(container.outboxRepo, container.events, rbac),
  );
  adminApp.route(
    "/queues",
    createQueuesAdminRouter(container.events, container.cron, rbac),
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
