import { describe, expect, it } from "vitest";
import { productSalesChannelLink, variantPriceSetLink } from "@zay/db";
import { createTestZayKernel } from "./helpers/test-db.js";

describe("RemoteQuery v2 (Nested Graphs, Operators, Sorting, Pagination)", () => {
  it("hydrates multi-hop product -> variants -> price_set alongside sales_channel links with dot-path field projection", async () => {
    const kernel = await createTestZayKernel({}, { silentNotifications: true });
    const { product, pricing, salesChannel } = kernel.modules;

    const webChannel = await salesChannel.create({ name: "Web Store", isDefault: true });
    const mobileChannel = await salesChannel.create({ name: "Mobile App" });

    const p1 = await product.create({
      title: "Myanmar Tea",
      status: "published",
      variants: [
        { title: "50g Pack", sku: "TEA-50" },
        { title: "250g Pack", sku: "TEA-250" },
      ],
    });
    const p2 = await product.create({
      title: "Shan Coffee",
      status: "draft",
      variants: [{ title: "200g", sku: "COF-200" }],
    });

    const psSmall = await pricing.createPriceSet([{ currencyCode: "mmk", amount: 3500 }]);
    const psLarge = await pricing.createPriceSet([{ currencyCode: "mmk", amount: 14000 }]);

    await kernel.linkRegistry.createLink(productSalesChannelLink, p1.id, webChannel.id);
    await kernel.linkRegistry.createLink(productSalesChannelLink, p1.id, mobileChannel.id);
    await kernel.linkRegistry.createLink(productSalesChannelLink, p2.id, webChannel.id);

    await kernel.linkRegistry.createLink(
      variantPriceSetLink,
      p1.variants[0]!.id,
      psSmall.id,
    );
    await kernel.linkRegistry.createLink(
      variantPriceSetLink,
      p1.variants[1]!.id,
      psLarge.id,
    );

    const rows = await kernel.remoteQuery.graph<{
      id: string;
      title: string;
      sales_channel: Array<{ id: string; name: string }>;
      variants: Array<{
        sku: string;
        price_set: { id: string; prices: Array<{ amount: number }> } | null;
      }>;
    }>({
      entity: "product",
      filters: { status: "published" },
      fields: ["id", "title", "variants.sku", "variants.price_set.*"],
      links: [
        "sales_channel",
        {
          path: "variants",
          sort: { sku: "asc" },
        },
        "variants.price_set",
      ],
    });

    expect(rows).toHaveLength(1);
    const first = rows[0]!;
    expect(first.title).toBe("Myanmar Tea");
    expect(first.sales_channel.map((sc) => sc.id).sort()).toEqual(
      [mobileChannel.id, webChannel.id].sort(),
    );
    expect(first.variants.map((v) => v.sku)).toEqual(["TEA-250", "TEA-50"]);
    expect(first.variants[0]?.price_set?.prices[0]?.amount).toBe(14000);
    expect(first.variants[1]?.price_set?.prices[0]?.amount).toBe(3500);
    // Unrequested root/variant attributes are stripped
    expect((first as Record<string, unknown>).status).toBeUndefined();
    expect((first.variants[0] as Record<string, unknown>).title).toBeUndefined();

    await kernel.shutdown();
  });

  it("supports linked-entity filters, operator predicates, multi-key sorting, and graphWithCount pagination", async () => {
    const kernel = await createTestZayKernel({}, { silentNotifications: true });
    const { product, salesChannel } = kernel.modules;

    const web = await salesChannel.create({ name: "Web" });
    const pos = await salesChannel.create({ name: "POS" });

    const a = await product.create({
      title: "Almond Latte",
      status: "published",
      metadata: { rank: 20 },
    });
    const b = await product.create({
      title: "Berry Smoothie",
      status: "published",
      metadata: { rank: 10 },
    });
    const c = await product.create({
      title: "Citrus Tonic",
      status: "published",
      metadata: { rank: 30 },
    });

    await kernel.linkRegistry.createLink(productSalesChannelLink, a.id, web.id);
    await kernel.linkRegistry.createLink(productSalesChannelLink, b.id, web.id);
    await kernel.linkRegistry.createLink(productSalesChannelLink, c.id, pos.id);

    // Filter root products linked to `web`, sort descending by metadata.rank, paginate limit 1 offset 1
    const paged = await kernel.remoteQuery.graphWithCount<{ id: string; title: string }>({
      entity: "product",
      filters: {
        "sales_channel.id": web.id,
        title: { $ne: "Excluded" },
      },
      links: ["sales_channel"],
      sort: { "metadata.rank": "desc" },
      pagination: { limit: 1, offset: 1 },
    });

    expect(paged.metadata).toEqual({ count: 2, limit: 1, offset: 1 });
    expect(paged.data.map((p) => p.title)).toEqual(["Berry Smoothie"]);

    // Test $contains and $in operators ("Berry Smoothie" and "Citrus Tonic" both contain "i")
    const filtered = await kernel.remoteQuery.graph<{ title: string }>({
      entity: "product",
      filters: {
        title: { $contains: "i" },
        "metadata.rank": { $in: [10, 30] },
      },
      sort: { title: "asc" },
    });
    expect(filtered.map((p) => p.title)).toEqual(["Berry Smoothie", "Citrus Tonic"]);

    await kernel.shutdown();
  });
});
