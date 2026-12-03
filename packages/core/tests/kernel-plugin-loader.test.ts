import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { defineLink } from "@zay/db";
import { definePlugin } from "@zay/types";
import { createZayKernel } from "../src/kernel/create-kernel.js";
import { requirePermission, type ZayHonoEnv } from "../src/rbac/middleware.js";

describe("createZayKernel & PluginLoader Integration", () => {
  it("loads plugins, merges links/permissions, mounts store/admin routes, and runs cron/events", async () => {
    const eventsReceived: string[] = [];
    let cronTicks = 0;

    const loyaltyLink = defineLink(
      { module: "customer", entity: "customer" },
      { module: "loyalty", entity: "loyalty_account" },
    );

    const loyaltyPlugin = definePlugin<Hono<ZayHonoEnv>>({
      name: "@acme/zay-loyalty",
      version: "1.0.0",
      description: "Sample clean-room loyalty plugin",
      links: [loyaltyLink],
      permissions: [
        { key: "loyalty:read", description: "Read loyalty accounts", module: "loyalty" },
      ],
      setup(ctx) {
        const storeRouter = new Hono<ZayHonoEnv>();
        storeRouter.get("/points", (c) => c.json({ points: 250 }));
        ctx.mountStoreRouter("/loyalty", storeRouter);

        const adminRouter = new Hono<ZayHonoEnv>();
        adminRouter.get(
          "/summary",
          requirePermission(ctx.rbac, "loyalty:read"),
          (c) => c.json({ activeAccounts: 42 }),
        );
        ctx.mountAdminRouter("/loyalty", adminRouter);

        ctx.events.subscribe("order.placed", (payload) => {
          eventsReceived.push(payload.orderId);
        });

        ctx.cron.schedule("loyalty:sync", "*/5 * * * *", () => {
          cronTicks += 1;
        });
      },
    });

    const kernel = await createZayKernel(
      { plugins: [loyaltyPlugin] },
      {
        silentNotifications: true,
        authMiddleware: async (c, next) => {
          const role = c.req.header("x-zay-role");
          c.set("principal", role ? { id: "usr_admin", roles: [role] } : null);
          await next();
        },
      },
    );

    // Public store plugin route
    const storeRes = await kernel.app.request("/store/loyalty/points");
    expect(storeRes.status).toBe(200);
    expect(await storeRes.json()).toEqual({ points: 250 });

    // RBAC-protected admin plugin route
    const forbiddenRes = await kernel.app.request("/admin/loyalty/summary", {
      headers: { "x-zay-role": "viewer" },
    });
    expect(forbiddenRes.status).toBe(403);

    const adminRes = await kernel.app.request("/admin/loyalty/summary", {
      headers: { "x-zay-role": "super_admin" },
    });
    expect(adminRes.status).toBe(200);
    expect(await adminRes.json()).toEqual({ activeAccounts: 42 });

    // Kernel meta lists plugin, link, providers, and cron job
    const metaRes = await kernel.app.request("/admin/kernel/meta", {
      headers: { "x-zay-role": "super_admin" },
    });
    expect(metaRes.status).toBe(200);
    const meta = (await metaRes.json()) as {
      plugins: Array<{ name: string }>;
      links: Array<{ tableName: string }>;
      cronJobs: Array<{ name: string }>;
    };
    expect(meta.plugins.map((p) => p.name)).toContain("@acme/zay-loyalty");
    expect(meta.links.map((l) => l.tableName)).toContain("link_customer_loyalty_account");
    expect(meta.cronJobs.map((j) => j.name)).toContain("loyalty:sync");

    // Event bus & cron trigger
    await kernel.events.emit("order.placed", { orderId: "ord_999" });
    expect(eventsReceived).toEqual(["ord_999"]);

    await kernel.cron.trigger("loyalty:sync");
    expect(cronTicks).toBe(1);

    await kernel.shutdown();
  });
});
