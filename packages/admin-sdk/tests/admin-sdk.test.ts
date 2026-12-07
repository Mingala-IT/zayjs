import { describe, expect, it } from "vitest";
import { hasPermissionMatch } from "../src/rbac.js";
import {
  collectAdminRoutes,
  collectZoneWidgets,
  defineAdminExtension,
} from "../src/registry.js";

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
});
