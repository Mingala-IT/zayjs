import { LinkRegistry } from "@zay/db/internal";
import { definePlugin } from "@zay/types";
import { Hono } from "hono";
import { describe, expect, it, vi } from "vitest";
import { InMemoryEventBus } from "#events/event-bus";
import type { ZayLogger } from "#kernel/logger";
import { PluginLoader } from "#kernel/plugin-loader";
import { FlatRateTaxProvider } from "#providers/defaults/flat-rate-tax.provider";
import { ProviderRegistry } from "#providers/registry";
import type { ZayHonoEnv } from "#rbac/middleware";
import { RbacService } from "#rbac/rbac-service";
import { WorkflowEngine } from "#workflow/engine";

function createTestPluginLoader(logger?: ZayLogger) {
  const storeApp = new Hono<ZayHonoEnv>();
  const adminApp = new Hono<ZayHonoEnv>();
  const providers = new ProviderRegistry();
  const events = new InMemoryEventBus();
  const rbac = new RbacService();
  const workflows = new WorkflowEngine();
  const linkRegistry = new LinkRegistry(
    [] as unknown as ConstructorParameters<typeof LinkRegistry>[0],
  );
  const remoteQuery = { graph: async () => [] } as unknown as ConstructorParameters<
    typeof PluginLoader
  >[0]["remoteQuery"];
  const cron = {
    schedule: vi.fn(),
    unschedule: vi.fn().mockReturnValue(true),
    trigger: vi.fn(),
    list: () => [],
    start: vi.fn(),
    stopAll: vi.fn(),
  };

  const loader = new PluginLoader({
    coreVersion: "0.1.0",
    storeApp,
    adminApp,
    providers,
    workflows,
    events,
    cron,
    rbac,
    linkRegistry,
    remoteQuery,
    mergedTables: {},
    publicPluginConfig: {},
    logger,
  });

  return { loader, providers };
}

describe("PluginLoader Unit", () => {
  it("sorts plugins by declared dependencies and rejects cycles and version mismatches", async () => {
    const order: string[] = [];
    const { loader } = createTestPluginLoader();

    const base = definePlugin({
      name: "@acme/base",
      version: "1.2.0",
      setup() {
        order.push("base");
      },
    });
    const ext = definePlugin({
      name: "@acme/ext",
      version: "1.0.0",
      dependencies: { "@acme/base": "^1.0.0" },
      setup() {
        order.push("ext");
      },
    });

    const summaries = await loader.loadAll([ext, base]);
    expect(order).toEqual(["base", "ext"]);
    expect(summaries.map((s) => s.name)).toEqual(["@acme/base", "@acme/ext"]);

    const { loader: badVersionLoader } = createTestPluginLoader();
    await expect(
      badVersionLoader.loadAll([
        base,
        definePlugin({
          name: "@acme/incompatible",
          version: "1.0.0",
          dependencies: { "@acme/base": "^2.0.0" },
          setup() {},
        }),
      ]),
    ).rejects.toThrow(/requires dependency "@acme\/base"/);

    const { loader: cyclicLoader } = createTestPluginLoader();
    await expect(
      cyclicLoader.loadAll([
        definePlugin({ name: "@acme/a", version: "1.0.0", dependencies: ["@acme/b"], setup() {} }),
        definePlugin({ name: "@acme/b", version: "1.0.0", dependencies: ["@acme/a"], setup() {} }),
      ]),
    ).rejects.toThrow(/Circular plugin dependency detected/);
  });

  it("restores replaced providers and logs teardown failures during batch rollback", async () => {
    const warn = vi.fn();
    const { loader, providers } = createTestPluginLoader({
      info: vi.fn(),
      warn,
      error: vi.fn(),
    });

    const originalTax = new FlatRateTaxProvider(0.05, "Original");
    const overrideTax = new FlatRateTaxProvider(0.15, "Override");

    providers.register("tax", originalTax);

    const firstPlugin = definePlugin({
      name: "@acme/good",
      version: "1.0.0",
      setup(ctx) {
        ctx.providers.replace?.("tax", overrideTax);
      },
      teardown() {
        throw new Error("teardown boom");
      },
    });

    const failingPlugin = definePlugin({
      name: "@acme/broken",
      version: "1.0.0",
      dependencies: ["@acme/good"],
      setup() {
        throw new Error("setup failed");
      },
    });

    await expect(loader.loadAll([firstPlugin, failingPlugin])).rejects.toThrow("setup failed");
    expect(providers.get("tax", "flat-rate-tax")).toBe(originalTax);
    expect(warn).toHaveBeenCalledWith(
      '[zay:plugin] Failed to tear down plugin "@acme/good" during rollback',
      { error: "teardown boom" },
    );
  });
});
