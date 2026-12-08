import { defineLink, RemoteQueryLimitError } from "@zay/db";
import {
  createDrizzleRemoteQueryAdapter,
  createRemoteQuery,
  LinkRegistry,
  PostgresLinkStore,
  products,
} from "@zay/db/internal";
import { describe, expect, it, vi } from "vitest";
import { createTestDbClient } from "../helpers/test-db.js";

describe("RemoteQuery SQL Pushdown & Complexity Limits", () => {
  it("pushes filters, sort, pagination, and count to adapter.query/count without calling findAll()", async () => {
    const dbClient = await createTestDbClient();
    const registry = new LinkRegistry(new PostgresLinkStore(dbClient.db));
    const link = defineLink(
      { module: "catalog", entity: "item" },
      { module: "tag", entity: "badge" },
    );
    registry.register(link);

    const findAllSpy = vi.fn(async () => {
      throw new Error("findAll() must not be called when pushdown is available");
    });
    const querySpy = vi.fn(async () => [{ id: "item_2", title: "Beta", status: "published" }]);
    const countSpy = vi.fn(async () => 42);

    const rq = createRemoteQuery(registry, { maxLimit: 50, maxDepth: 3 });
    rq.registerAdapter({
      module: "catalog",
      entity: "item",
      findByIds: async () => [],
      findAll: findAllSpy,
      query: querySpy,
      count: countSpy,
    });

    const result = await rq.graphWithCount({
      entity: "item",
      filters: { status: "published" },
      sort: { title: "asc" },
      pagination: { limit: 1, offset: 1 },
    });

    expect(findAllSpy).not.toHaveBeenCalled();
    expect(querySpy).toHaveBeenCalledWith({
      filters: { status: "published" },
      sort: { title: "asc" },
      pagination: { limit: 1, offset: 1 },
    });
    expect(countSpy).toHaveBeenCalledWith({ status: "published" });
    expect(result.metadata).toEqual({ count: 42, limit: 1, offset: 1 });
    expect(result.data).toHaveLength(1);
    expect(result.data[0]?.id).toBe("item_2");
  });

  it("enforces maxLimit and maxDepth complexity guardrails", async () => {
    const dbClient = await createTestDbClient();
    const registry = new LinkRegistry(new PostgresLinkStore(dbClient.db));
    const rq = createRemoteQuery(registry, { maxLimit: 10, maxDepth: 2 });

    rq.registerAdapter({
      module: "product",
      entity: "product",
      findByIds: async () => [],
      findAll: async () => [],
    });

    await expect(
      rq.graphWithCount({ entity: "product", pagination: { limit: 50 } }),
    ).rejects.toThrow(RemoteQueryLimitError);

    await expect(rq.graphWithCount({ entity: "product", links: ["a.b.c"] })).rejects.toThrow(
      RemoteQueryLimitError,
    );
  });

  it("executes real SQL pushdown via createDrizzleRemoteQueryAdapter on PGlite", async () => {
    const dbClient = await createTestDbClient();
    await dbClient.db.insert(products).values([
      { id: "p_a", title: "Alpha Shirt", handle: "alpha-shirt", status: "published" },
      { id: "p_b", title: "Beta Shirt", handle: "beta-shirt", status: "published" },
      { id: "p_c", title: "Gamma Draft", handle: "gamma-draft", status: "draft" },
    ]);

    const registry = new LinkRegistry(new PostgresLinkStore(dbClient.db));
    const rq = createRemoteQuery(registry);
    rq.registerAdapter(
      createDrizzleRemoteQueryAdapter({
        db: dbClient.db,
        table: products,
        module: "product",
        entity: "product",
        idColumn: products.id,
        columns: {
          id: products.id,
          title: products.title,
          handle: products.handle,
          status: products.status,
        },
      }),
    );

    const res = await rq.graphWithCount({
      entity: "product",
      filters: { status: "published", title: { $contains: "shirt" } },
      sort: { title: "desc" },
      pagination: { limit: 1, offset: 0 },
      fields: ["id", "title"],
    });

    expect(res.metadata.count).toBe(2);
    expect(res.data).toEqual([{ id: "p_b", title: "Beta Shirt" }]);
  });
});
