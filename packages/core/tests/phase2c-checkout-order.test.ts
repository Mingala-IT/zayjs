import { describe, expect, it } from "vitest";
import {
  salesChannelStockLocationLink,
  variantInventoryItemLink,
} from "@zay/db";
import type {
  CartDTO,
  OrderDTO,
  PaymentProvider,
} from "@zay/types";
import { createZayKernel } from "../src/kernel/create-kernel.js";

function createTestKernel() {
  return createZayKernel(
    {},
    {
      silentNotifications: true,
      authMiddleware: async (c, next) => {
        const role = c.req.header("x-zay-role");
        if (role) c.set("principal", { id: "usr_admin", roles: [role] });
        await next();
      },
    },
  );
}

describe("Phase 2C Full Checkout, Promotions, Split Fulfillment, Refunds & Saga Rollback", () => {
  it("runs complete checkout -> capture -> split fulfillment -> partial refund -> return E2E", async () => {
    const kernel = await createTestKernel();

    // Setup Region, Sales Channel, Stock Location, Product, Inventory, Promo
    const region = await kernel.modules.region.create({
      name: "US",
      currencyCode: "usd",
      taxInclusive: false,
      countries: [{ iso2: "us", iso3: "usa", name: "United States" }],
    });
    const channel = await kernel.modules.salesChannel.create({
      name: "Web",
      isDefault: true,
    });
    const warehouse = await kernel.modules.stockLocation.create({
      name: "US East WH",
    });
    await kernel.linkRegistry.createLink(
      salesChannelStockLocationLink,
      channel.id,
      warehouse.id,
    );

    const prodWf = await kernel.workflows.execute(kernel.createProductsWorkflow, {
      title: "Zay Studio Hoodie",
      status: "published",
      salesChannelIds: [channel.id],
      variants: [
        {
          title: "Charcoal / L",
          sku: "HOODIE-L",
          prices: [{ currencyCode: "usd", amount: 5000 }],
        },
      ],
    });
    const variant = prodWf.output.product.variants[0]!;

    const invItem = await kernel.modules.inventory.createItem({
      sku: "HOODIE-L",
      title: "Zay Studio Hoodie",
    });
    await kernel.modules.inventory.upsertLevel(invItem.id, {
      locationId: warehouse.id,
      stockedQuantity: 20,
    });
    await kernel.linkRegistry.createLink(
      variantInventoryItemLink,
      variant.id,
      invItem.id,
    );

    await kernel.modules.promotion.create({
      code: "WELCOME10",
      valueType: "percentage",
      value: 10,
    });

    // 1. Create Cart & add qty 2 (subtotal = 10000)
    const cartRes = await kernel.app.request("/store/carts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        regionId: region.id,
        salesChannelId: channel.id,
        email: "buyer@zay.local",
      }),
    });
    expect(cartRes.status).toBe(201);
    const { cart: createdCart } = (await cartRes.json()) as { cart: CartDTO };

    await kernel.app.request(`/store/carts/${createdCart.id}/line-items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ variantId: variant.id, quantity: 2 }),
    });

    // 2. Apply WELCOME10 (-10% = -1000) & attach flat-rate shipping (+500)
    await kernel.app.request(`/store/carts/${createdCart.id}/promotions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: "WELCOME10" }),
    });
    const shipRes = await kernel.app.request(
      `/store/carts/${createdCart.id}/shipping-methods`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ providerId: "flat-rate", name: "Standard" }),
      },
    );
    const { cart: pricedCart } = (await shipRes.json()) as { cart: CartDTO };
    expect(pricedCart.subtotal).toBe(10000);
    expect(pricedCart.discountTotal).toBe(1000);
    expect(pricedCart.shippingTotal).toBe(500);
    // 5% tax on (9000 + 500) = 475 -> total = 9975
    expect(pricedCart.taxTotal).toBe(475);
    expect(pricedCart.total).toBe(9975);

    // 3. Complete cart via Saga workflow
    const placedEvents: string[] = [];
    kernel.events.subscribe("order.placed", (p) => {
      placedEvents.push(p.orderId);
    });

    const completeRes = await kernel.app.request(
      `/store/carts/${createdCart.id}/complete`,
      { method: "POST" },
    );
    expect(completeRes.status).toBe(201);
    const { order } = (await completeRes.json()) as { order: OrderDTO };
    expect(order.total).toBe(9975);
    expect(order.paymentStatus).toBe("authorized");
    expect(placedEvents).toEqual([order.id]);

    // Verify inventory was reserved (20 stocked, 2 reserved, 18 available)
    const invAfter = await kernel.modules.inventory.retrieveItem(invItem.id);
    expect(invAfter?.levels[0]?.reservedQuantity).toBe(2);
    expect(invAfter?.levels[0]?.availableQuantity).toBe(18);

    // 4. Admin captures payment -> status becomes "captured"
    const capRes = await kernel.app.request(`/admin/orders/${order.id}/capture`, {
      method: "POST",
      headers: { "x-zay-role": "store_manager" },
    });
    expect(capRes.status).toBe(200);
    const { order: capturedOrder } = (await capRes.json()) as { order: OrderDTO };
    expect(capturedOrder.paymentStatus).toBe("captured");

    // 5. Split fulfillment: ship 1 unit first -> partially_fulfilled, then ship 1 more -> fulfilled
    const orderItemId = order.items[0]!.id;
    const ful1Res = await kernel.app.request(`/admin/orders/${order.id}/fulfillments`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-zay-role": "fulfillment_staff" },
      body: JSON.stringify({
        locationId: warehouse.id,
        items: [{ orderItemId, quantity: 1 }],
      }),
    });
    expect(ful1Res.status).toBe(201);
    expect(((await ful1Res.json()) as { order: OrderDTO }).order.fulfillmentStatus).toBe(
      "partially_fulfilled",
    );

    const ful2Res = await kernel.app.request(`/admin/orders/${order.id}/fulfillments`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-zay-role": "fulfillment_staff" },
      body: JSON.stringify({
        locationId: warehouse.id,
        items: [{ orderItemId, quantity: 1 }],
      }),
    });
    expect(ful2Res.status).toBe(201);
    const ful2Body = (await ful2Res.json()) as { order: OrderDTO };
    expect(ful2Body.order.fulfillmentStatus).toBe("fulfilled");
    expect(ful2Body.order.fulfillments).toHaveLength(2);

    // 6. Partial refund (2000 cents) -> partially_refunded
    const refRes = await kernel.app.request(`/admin/orders/${order.id}/refund`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-zay-role": "store_manager" },
      body: JSON.stringify({ amount: 2000, reason: "Shipping delay credit" }),
    });
    expect(refRes.status).toBe(200);
    expect(((await refRes.json()) as { order: OrderDTO }).order.paymentStatus).toBe(
      "partially_refunded",
    );

    // 7. Return request on 1 item
    const retRes = await kernel.app.request(`/admin/orders/${order.id}/returns`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-zay-role": "store_manager" },
      body: JSON.stringify({
        items: [{ orderItemId, quantity: 1 }],
        reason: "Size exchange",
      }),
    });
    expect(retRes.status).toBe(201);

    await kernel.shutdown();
  });

  it("rolls back inventory reservations to 0 if payment authorization fails during completeCartWorkflow", async () => {
    const kernel = await createTestKernel();

    // Register a failing payment provider
    const failingPayment: PaymentProvider = {
      id: "failing-card",
      async authorize() {
        throw new Error("Card issuer declined transaction");
      },
      async capture() {
        throw new Error("unused");
      },
      async refund() {
        throw new Error("unused");
      },
      async cancel() {
        throw new Error("unused");
      },
      async getStatus() {
        return "error";
      },
    };
    kernel.providers.register("payment", failingPayment);

    const region = await kernel.modules.region.create({ name: "US", currencyCode: "usd" });
    const warehouse = await kernel.modules.stockLocation.create({ name: "WH" });
    const prodWf = await kernel.workflows.execute(kernel.createProductsWorkflow, {
      title: "Limited Jacket",
      status: "published",
      variants: [
        { title: "M", sku: "JKT-M", prices: [{ currencyCode: "usd", amount: 9000 }] },
      ],
    });
    const variant = prodWf.output.product.variants[0]!;
    const inv = await kernel.modules.inventory.createItem({ sku: "JKT-M" });
    await kernel.modules.inventory.upsertLevel(inv.id, {
      locationId: warehouse.id,
      stockedQuantity: 5,
    });
    await kernel.linkRegistry.createLink(variantInventoryItemLink, variant.id, inv.id);

    const cart = await kernel.modules.cart.create({ regionId: region.id });
    await kernel.modules.cart.addLineItem(cart.id, { variantId: variant.id, quantity: 3 });

    const failRes = await kernel.app.request(`/store/carts/${cart.id}/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentProviderId: "failing-card" }),
    });
    expect(failRes.status).toBe(400);

    // Inventory reservation MUST be compensated back to 0!
    const afterInv = await kernel.modules.inventory.retrieveItem(inv.id);
    expect(afterInv?.levels[0]?.reservedQuantity).toBe(0);
    expect(afterInv?.levels[0]?.availableQuantity).toBe(5);

    // Zero orphaned orders created
    expect(await kernel.modules.order.list()).toHaveLength(0);

    await kernel.shutdown();
  });
});
