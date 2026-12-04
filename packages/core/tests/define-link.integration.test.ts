import { describe, expect, it } from "vitest";
import {
  createRemoteQuery,
  defineLink,
  getLinkTableName,
  LinkRegistry,
  PostgresLinkStore,
} from "@zay/db";
import { createTestDbClient } from "./helpers/test-db.js";

describe("defineLink + RemoteQueryEngine (Domain Isolation)", () => {
  it("generates a decoupled Drizzle pivot table and hydrates cross-module graphs", async () => {
    const productSalesChannelLink = defineLink(
      { module: "product", entity: "product" },
      { module: "sales_channel", entity: "sales_channel" },
    );

    expect(productSalesChannelLink.tableName).toBe("link_product_sales_channel");
    expect(getLinkTableName(productSalesChannelLink)).toBe(
      "link_product_sales_channel",
    );

    const dbClient = await createTestDbClient();
    const registry = new LinkRegistry(new PostgresLinkStore(dbClient.db));
    registry.register(productSalesChannelLink);

    await registry.createLink(productSalesChannelLink, "prod_1", "sc_web");
    await registry.createLink(productSalesChannelLink, "prod_1", "sc_mobile");
    await registry.createLink(productSalesChannelLink, "prod_2", "sc_web");

    const remoteQuery = createRemoteQuery(registry);

    const products = [
      { id: "prod_1", title: "Cotton Tee", status: "published" },
      { id: "prod_2", title: "Canvas Tote", status: "published" },
    ];
    const channels = [
      { id: "sc_web", name: "Web Storefront" },
      { id: "sc_mobile", name: "Mobile App" },
    ];

    remoteQuery.registerAdapter({
      module: "product",
      entity: "product",
      async findByIds(ids) {
        return products.filter((p) => ids.includes(p.id));
      },
      async findAll() {
        return products;
      },
    });

    remoteQuery.registerAdapter({
      module: "sales_channel",
      entity: "sales_channel",
      async findByIds(ids) {
        return channels.filter((c) => ids.includes(c.id));
      },
      async findAll() {
        return channels;
      },
    });

    const graph = await remoteQuery.graph({
      entity: "product",
      fields: ["id", "title"],
      links: ["sales_channel"],
    });

    expect(graph).toEqual([
      {
        id: "prod_1",
        title: "Cotton Tee",
        sales_channel: [
          { id: "sc_web", name: "Web Storefront" },
          { id: "sc_mobile", name: "Mobile App" },
        ],
      },
      {
        id: "prod_2",
        title: "Canvas Tote",
        sales_channel: [{ id: "sc_web", name: "Web Storefront" }],
      },
    ]);

    // Dismiss a link and verify reverse traversal reflects the removal
    await registry.dismissLink(productSalesChannelLink, "prod_1", "sc_mobile");
    const reverseGraph = await remoteQuery.graph({
      entity: "sales_channel",
      links: ["product"],
    });

    const mobile = reverseGraph.find((c) => c.id === "sc_mobile");
    expect(mobile?.product).toEqual([]);
  });
});
