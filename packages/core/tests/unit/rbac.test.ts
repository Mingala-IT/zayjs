import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { requirePermission, type ZayHonoEnv } from "../../src/rbac/middleware.js";
import { matchPermission, RbacService } from "../../src/rbac/rbac-service.js";

describe("Built-in RBAC Service & Middleware", () => {
  it("evaluates exact, resource wildcard, and global wildcard permissions", () => {
    expect(matchPermission("*", "orders:write")).toBe(true);
    expect(matchPermission("orders:*", "orders:write")).toBe(true);
    expect(matchPermission("orders:read", "orders:write")).toBe(false);
    expect(matchPermission("products:read", "orders:read")).toBe(false);
  });

  it("enforces 401/403/200 on Hono /admin routes via requirePermission", async () => {
    const rbac = new RbacService();
    const app = new Hono<ZayHonoEnv>();

    app.use("*", async (c, next) => {
      const role = c.req.header("x-zay-role");
      c.set("principal", role ? { id: "usr_1", roles: [role] } : null);
      await next();
    });

    app.get(
      "/admin/orders",
      requirePermission(rbac, "orders:write"),
      (c) => c.json({ ok: true }),
    );

    const unauth = await app.request("/admin/orders");
    expect(unauth.status).toBe(401);

    const viewer = await app.request("/admin/orders", {
      headers: { "x-zay-role": "viewer" },
    });
    expect(viewer.status).toBe(403);

    const manager = await app.request("/admin/orders", {
      headers: { "x-zay-role": "store_manager" },
    });
    expect(manager.status).toBe(200);
  });
});
