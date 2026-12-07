import { describe, expect, it } from "vitest";
import type { ProductDTO, RegionDTO, SalesChannelDTO } from "@zay/types";
import { createTestZayKernel } from "./helpers/test-db.js";

function createTestKernel() {
  return createTestZayKernel(
    {},
    {
      silentNotifications: true,
      authMiddleware: async (c, next) => {
        const role = c.req.header("x-zay-role");
        c.set("principal", role ? { id: "usr_test", roles: [role] } : null);
        await next();
      },
    },
  );
}

describe("Catalog & Pricing (Regions, Sales Channels, Products, Price Lists)", () => {
  it("supports Region CRUD, RBAC guards, and public /store/regions", async () => {
    const kernel = await createTestKernel();

    // Viewer cannot create regions (requires settings:manage)
    const denied = await kernel.app.request("/admin/regions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-zay-role": "viewer" },
      body: JSON.stringify({ name: "Myanmar", currencyCode: "mmk" }),
    });
    expect(denied.status).toBe(403);

    // Super admin creates a tax-inclusive Myanmar region
    const created = await kernel.app.request("/admin/regions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-zay-role": "super_admin" },
      body: JSON.stringify({
        name: "Myanmar",
        currencyCode: "MMK",
        taxInclusive: true,
        countries: [{ iso2: "mm", iso3: "mmr", name: "Myanmar" }],
      }),
    });
    expect(created.status).toBe(201);
    const { data: { region } } = (await created.json()) as {
      data: { region: RegionDTO };
    };
    expect(region.currencyCode).toBe("mmk");
    expect(region.taxInclusive).toBe(true);
    expect(region.countries).toHaveLength(1);

    // Public storefront reads regions without auth
    const storeRes = await kernel.app.request("/store/regions");
    expect(storeRes.status).toBe(200);
    const { data: storeBody } = (await storeRes.json()) as {
      data: { regions: RegionDTO[]; count: number };
    };
    expect(storeBody.count).toBe(1);
    expect(storeBody.regions[0]?.id).toBe(region.id);

    await kernel.shutdown();
  });

  it("calculates multi-currency, quantity-tiered, sale, override, and expired Price Lists accurately", async () => {
    const kernel = await createTestKernel();
    const { pricing } = kernel.modules;

    const priceSet = await pricing.createPriceSet([
      { currencyCode: "usd", amount: 3000 },
      { currencyCode: "usd", amount: 2500, minQuantity: 5, maxQuantity: 20 },
      { currencyCode: "mmk", amount: 45000 },
    ]);

    // 1. Base single unit USD
    const baseUsd = await pricing.calculatePrices([priceSet.id], {
      currencyCode: "usd",
      quantity: 1,
    });
    expect(baseUsd.get(priceSet.id)).toMatchObject({
      calculatedAmount: 3000,
      originalAmount: 3000,
      priceListType: null,
    });

    // 2. Quantity tier (qty=6 hits 2500 tier)
    const tieredUsd = await pricing.calculatePrices([priceSet.id], {
      currencyCode: "usd",
      quantity: 6,
    });
    expect(tieredUsd.get(priceSet.id)?.calculatedAmount).toBe(2500);

    // 3. Multi-currency MMK
    const baseMmk = await pricing.calculatePrices([priceSet.id], {
      currencyCode: "mmk",
    });
    expect(baseMmk.get(priceSet.id)?.calculatedAmount).toBe(45000);

    // 4. Active "sale" Price List lowers calculatedAmount while preserving originalAmount
    const saleList = await pricing.createPriceList({
      title: "Weekend Flash Sale",
      type: "sale",
      status: "active",
      startsAt: new Date(Date.now() - 60_000).toISOString(),
      endsAt: new Date(Date.now() + 60_000).toISOString(),
      prices: [{ priceSetId: priceSet.id, currencyCode: "usd", amount: 2200 }],
    });
    const saleResult = await pricing.calculatePrices([priceSet.id], {
      currencyCode: "usd",
    });
    expect(saleResult.get(priceSet.id)).toMatchObject({
      calculatedAmount: 2200,
      originalAmount: 3000,
      priceListId: saleList.id,
      priceListType: "sale",
    });

    // 5. Expired Price List is ignored
    await pricing.createPriceList({
      title: "Expired Promo",
      type: "sale",
      status: "active",
      endsAt: new Date(Date.now() - 10_000).toISOString(),
      prices: [{ priceSetId: priceSet.id, currencyCode: "usd", amount: 500 }],
    });
    const afterExpired = await pricing.calculatePrices([priceSet.id], {
      currencyCode: "usd",
    });
    expect(afterExpired.get(priceSet.id)?.calculatedAmount).toBe(2200);

    // 6. Active "override" Price List replaces both calculatedAmount & originalAmount
    const overrideList = await pricing.createPriceList({
      title: "B2B Contract Override",
      type: "override",
      status: "active",
      prices: [{ priceSetId: priceSet.id, currencyCode: "usd", amount: 2600 }],
    });
    const overrideResult = await pricing.calculatePrices([priceSet.id], {
      currencyCode: "usd",
    });
    expect(overrideResult.get(priceSet.id)).toMatchObject({
      calculatedAmount: 2600,
      originalAmount: 2600,
      priceListId: overrideList.id,
      priceListType: "override",
    });

    await kernel.shutdown();
  });

  it("filters /store/products by sales_channel_id and prices dynamically by region_id", async () => {
    const kernel = await createTestKernel();

    // Create two regions & two sales channels
    const mmRegion = await kernel.modules.region.create({
      name: "Myanmar",
      currencyCode: "mmk",
    });
    const webChannel = await kernel.modules.salesChannel.create({
      name: "Web",
      isDefault: true,
    });
    const posChannel = await kernel.modules.salesChannel.create({
      name: "POS",
    });

    // Create a published product via /admin/products (runs createProductsWorkflow)
    const prodRes = await kernel.app.request("/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-zay-role": "store_manager" },
      body: JSON.stringify({
        title: "Zay Linen Shirt",
        status: "published",
        salesChannelIds: [webChannel.id],
        variants: [
          {
            title: "White / L",
            sku: "LINEN-WHT-L",
            prices: [
              { currencyCode: "usd", amount: 4900 },
              { currencyCode: "mmk", amount: 75000 },
            ],
          },
        ],
      }),
    });
    expect(prodRes.status).toBe(201);
    const { data: { product } } = (await prodRes.json()) as {
      data: { product: ProductDTO };
    };

    // Query /store/products scoped to Web channel + Myanmar region -> priced in MMK
    const webStoreRes = await kernel.app.request(
      `/store/products?sales_channel_id=${webChannel.id}&region_id=${mmRegion.id}`,
    );
    expect(webStoreRes.status).toBe(200);
    const { data: webBody } = (await webStoreRes.json()) as {
      data: { products: ProductDTO[]; count: number };
    };
    expect(webBody.count).toBe(1);
    expect(webBody.products[0]?.variants[0]?.calculatedPrice).toMatchObject({
      currencyCode: "mmk",
      calculatedAmount: 75000,
    });

    // Query /store/products scoped to POS channel -> 0 products until linked
    const posEmpty = await kernel.app.request(
      `/store/products?sales_channel_id=${posChannel.id}`,
    );
    expect(((await posEmpty.json()) as { data: { count: number } }).data.count).toBe(0);

    // Link product to POS channel via /admin/sales-channels/:id/products
    const linkRes = await kernel.app.request(
      `/admin/sales-channels/${posChannel.id}/products`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-zay-role": "store_manager" },
        body: JSON.stringify({ add: [product.id] }),
      },
    );
    expect(linkRes.status).toBe(200);
    const { data: linkBody } = (await linkRes.json()) as {
      data: {
        sales_channel: SalesChannelDTO;
        added: number;
      };
    };
    expect(linkBody.added).toBe(1);

    const posPopulated = await kernel.app.request(
      `/store/products?sales_channel_id=${posChannel.id}`,
    );
    expect(((await posPopulated.json()) as { data: { count: number } }).data.count).toBe(1);

    await kernel.shutdown();
  });
});
