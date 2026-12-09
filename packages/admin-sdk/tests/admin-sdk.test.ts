import { describe, expect, it } from "vitest";
import { hasPermissionMatch } from "../src/rbac.js";
import { collectAdminRoutes, collectZoneWidgets, defineAdminExtension } from "../src/registry.js";

const DummyWidget = () => null;

describe("@zay/admin-sdk", () => {
  it("matches exact and wildcard RBAC permissions cleanly", () => {
    expect(hasPermissionMatch(["*"], "orders:write")).toBe(true);
    expect(hasPermissionMatch(["orders:*"], "orders:read")).toBe(true);
    expect(hasPermissionMatch(["orders:read"], "orders:write")).toBe(false);
  });

  it("collects, sorts, and permission-filters zone widgets and routes", () => {
    const ext = defineAdminExtension({
      pluginName: "@acme/zay-sample",
      widgets: [
        { id: "second", zone: "order.details.after", order: 20, component: DummyWidget },
        { id: "first", zone: "order.details.after", order: 10, component: DummyWidget },
        {
          id: "restricted",
          zone: "order.details.after",
          order: 5,
          requiredPermission: "settings:manage",
          component: DummyWidget,
        },
      ],
      routes: [
        {
          id: "loyalty-route",
          path: "/loyalty",
          label: "Loyalty",
          requiredPermission: "orders:read",
          component: DummyWidget,
        },
      ],
    });

    const viewerWidgets = collectZoneWidgets([ext], "order.details.after", ["orders:read"]);
    expect(viewerWidgets.map((w) => w.id)).toEqual(["first", "second"]);

    const adminWidgets = collectZoneWidgets([ext], "order.details.after", ["*"]);
    expect(adminWidgets.map((w) => w.id)).toEqual(["restricted", "first", "second"]);

    const routes = collectAdminRoutes([ext], ["orders:read"]);
    expect(routes.map((r) => r.path)).toEqual(["/loyalty"]);
  });

  it("deduplicates widgets by id and routes by path across extensions", () => {
    const extA = defineAdminExtension({
      pluginName: "@acme/ext-a",
      widgets: [
        { id: "shared-widget", zone: "dashboard.after", order: 10, component: DummyWidget },
      ],
      routes: [{ id: "r1", path: "/shared", label: "First", component: DummyWidget }],
    });
    const extB = defineAdminExtension({
      pluginName: "@acme/ext-b",
      widgets: [{ id: "shared-widget", zone: "dashboard.after", order: 5, component: DummyWidget }],
      routes: [{ id: "r2", path: "/shared", label: "Second", component: DummyWidget }],
    });

    const widgets = collectZoneWidgets([extA, extB], "dashboard.after");
    expect(widgets).toHaveLength(1);
    expect(widgets[0]?.order).toBe(10);

    const routes = collectAdminRoutes([extA, extB]);
    expect(routes).toHaveLength(1);
    expect(routes[0]?.label).toBe("First");
  });
});
