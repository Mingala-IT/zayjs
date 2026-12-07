import { describe, expect, it } from "vitest";
import {
  InMemoryCacheStore,
  projectFields,
} from "../src/index.js";
import { createTestZayKernel } from "./helpers/test-db.js";

describe("Response Caching & Field Projection", () => {
  it("supports TTL caching, prefix invalidation, and ?fields= projection on /store/products", async () => {
    const cache = new InMemoryCacheStore();
    await cache.set("store:products:usd", [{ id: "p1" }], 60_000);
    expect(await cache.get("store:products:usd")).toEqual([{ id: "p1" }]);
    await cache.delByPrefix("store:products:");
    expect(await cache.get("store:products:usd")).toBeNull();

    const projected = projectFields(
      [{ id: "p1", title: "Tee", handle: "tee", description: "Long text" }],
      "id,handle",
    );
    expect(projected).toEqual([{ id: "p1", handle: "tee" }]);

    const kernel = await createTestZayKernel({}, { silentNotifications: true });
    await kernel.workflows.execute(kernel.coreWorkflows.createProducts, {
      title: "Studio Mug",
      handle: "studio-mug",
      status: "published",
      variants: [
        { title: "Standard", sku: "MUG-1", prices: [{ currencyCode: "usd", amount: 1800 }] },
      ],
    });

    const res = await kernel.app.request("/store/products?fields=id,handle");
    expect(res.status).toBe(200);
    const { data: body } = (await res.json()) as {
      data: { products: Array<Record<string, unknown>> };
    };
    expect(Object.keys(body.products[0] ?? {}).sort()).toEqual(["handle", "id"]);
  });
});
