import { describe, expect, it } from "vitest";
import type { OrderClaimDTO, OrderDTO, OrderExchangeDTO } from "@zay/types";
import { createZayKernel } from "../src/kernel/create-kernel.js";

function createTestKernel() {
  return createZayKernel(
    {},
    {
      silentNotifications: true,
      authMiddleware: async (c, next) => {
        const role = c.req.header("x-zay-role");
        c.set("principal", role ? { id: "usr_admin", roles: [role] } : null);
        await next();
      },
    },
  );
}

describe("Warehouse Allocation, Shipment Decrement, Exchanges & Claims", () => {
  it("allocates stock by SalesChannel <-> StockLocation priority, splits when needed, and decrements stockedQuantity on shipment", async () => {
    const kernel = await createTestKernel();
    const {
      region,
      salesChannel,
      stockLocation,
      inventory,
      cart,
      fulfillment,
    } = kernel.modules;

    const mm = await region.create({
      name: "Myanmar",
      currencyCode: "mmk",
      taxInclusive: true,
      automaticTaxes: true,
      countries: [{ iso2: "mm", name: "Myanmar" }],
    });
    const sc = await salesChannel.create({ name: "Web", isDefault: true });
    const whPrimary = await stockLocation.create({ name: "Yangon Main (Priority 1)" });
    const whSecondary = await stockLocation.create({ name: "Mandalay Hub (Priority 2)" });

    // Link Mandalay first chronologically, then Yangon with higher priority (1 < 2)
    await kernel.app.request(`/admin/stock-locations/${whSecondary.id}/sales-channels`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-zay-role": "super_admin" },
      body: JSON.stringify({ add: [{ salesChannelId: sc.id, priority: 2 }] }),
    });
    await kernel.app.request(`/admin/stock-locations/${whPrimary.id}/sales-channels`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-zay-role": "super_admin" },
      body: JSON.stringify({ add: [{ salesChannelId: sc.id, priority: 1 }] }),
    });

    const created = await kernel.workflows.execute(kernel.coreWorkflows.createProducts, {
      title: "Laphet Tea",
      status: "published",
      salesChannelIds: [sc.id],
      variants: [{ title: "100g", sku: "LP-100", prices: [{ currencyCode: "mmk", amount: 5000 }] }],
    });
    const variant = created.output.product.variants[0]!;

    const invItem = await inventory.createItem({ sku: "LP-100", title: "Laphet Tea" });
    await kernel.linkRegistry.createLink("link_product_variant_inventory_item", variant.id, invItem.id);

    // Primary warehouse holds 3 units, secondary holds 4 units (neither single warehouse fits 5, combined 7 fits)
    await inventory.upsertLevel(invItem.id, { locationId: whPrimary.id, stockedQuantity: 3 });
    await inventory.upsertLevel(invItem.id, { locationId: whSecondary.id, stockedQuantity: 4 });

    // First verify Priority 1 (Yangon) wins over Priority 2 (Mandalay) for a 2-unit order even though Mandalay was linked first
    const priorityCart = await cart.create({
      regionId: mm.id,
      salesChannelId: sc.id,
      email: "priority@example.com",
    });
    await cart.addLineItem(priorityCart.id, { variantId: variant.id, quantity: 2 });
    await kernel.workflows.execute(kernel.coreWorkflows.completeCart, { cartId: priorityCart.id });
    const priorityResList = await inventory.listReservations({ inventoryItemId: invItem.id });
    expect(priorityResList).toHaveLength(1);
    expect(priorityResList[0]?.locationId).toBe(whPrimary.id);
    // Re-top up whPrimary to 3 available (5 stocked, 2 reserved = 3 available) so split test next has 3 avail in Primary + 4 avail in Secondary
    await inventory.upsertLevel(invItem.id, { locationId: whPrimary.id, stockedQuantity: 5 });

    // Cart ordering 5 units splits across Priority 1 (3 remaining available) + Priority 2 (2)
    const c = await cart.create({
      regionId: mm.id,
      salesChannelId: sc.id,
      email: "buyer@example.com",
    });
    await cart.addLineItem(c.id, { variantId: variant.id, quantity: 5 });

    const checkout = await kernel.workflows.execute(kernel.coreWorkflows.completeCart, {
      cartId: c.id,
    });
    const order = checkout.output.order;

    // Verify split reservations: Yangon now has initial 2 + split 3 = 5 reserved, Mandalay has 2 reserved
    const allRes = await inventory.listReservations({ inventoryItemId: invItem.id });
    const ygnRes = allRes.filter((r) => r.locationId === whPrimary.id);
    const mdyRes = allRes.filter((r) => r.locationId === whSecondary.id);
    expect(ygnRes.reduce((s, r) => s + r.quantity, 0)).toBe(5);
    expect(mdyRes.reduce((s, r) => s + r.quantity, 0)).toBe(2);

    // Partial fulfillment (2 units) from Yangon, shipped via HTTP admin route -> decrements stockedQuantity 5 -> 3 & reserved 5 -> 3
    const fulRes = await kernel.workflows.execute(kernel.coreWorkflows.createFulfillment, {
      orderId: order.id,
      locationId: whPrimary.id,
      items: [{ orderItemId: order.items[0]!.id, quantity: 2 }],
    });
    const shipRes = await kernel.app.request(
      `/admin/orders/${order.id}/fulfillments/${fulRes.output.fulfillment.id}/ship`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-zay-role": "super_admin" },
        body: JSON.stringify({ trackingNumber: "YGN-001" }),
      },
    );
    expect(shipRes.status).toBe(200);

    // Repeating ship is idempotent and does NOT double-decrement
    await fulfillment.markShipped(fulRes.output.fulfillment.id, undefined, order.id);

    const invAfterPartialShip = await inventory.retrieveItem(invItem.id);
    const primaryLevel = invAfterPartialShip?.levels.find((l) => l.locationId === whPrimary.id);
    expect(primaryLevel?.stockedQuantity).toBe(3);
    expect(primaryLevel?.reservedQuantity).toBe(3);
    expect(primaryLevel?.availableQuantity).toBe(0);

    await kernel.shutdown();
  });

  it("processes Exchanges with positive/negative price-difference settlement and Damage/Missing-Item Claims", async () => {
    const kernel = await createTestKernel();
    const {
      region,
      salesChannel,
      stockLocation,
      inventory,
      cart,
    } = kernel.modules;

    const mm = await region.create({
      name: "Myanmar",
      currencyCode: "mmk",
      taxInclusive: true,
      automaticTaxes: true,
      countries: [{ iso2: "mm", name: "Myanmar" }],
    });
    const sc = await salesChannel.create({ name: "Web", isDefault: true });
    const wh = await stockLocation.create({ name: "Central Warehouse" });
    await kernel.linkRegistry.createLink("link_sales_channel_stock_location", sc.id, wh.id);

    const created = await kernel.workflows.execute(kernel.coreWorkflows.createProducts, {
      title: "Cotton Shirt",
      status: "published",
      salesChannelIds: [sc.id],
      variants: [
        { title: "Size M", sku: "SHIRT-M", prices: [{ currencyCode: "mmk", amount: 10000 }] },
        { title: "Size L (Premium)", sku: "SHIRT-L", prices: [{ currencyCode: "mmk", amount: 15000 }] },
      ],
    });
    const varM = created.output.product.variants[0]!;
    const varL = created.output.product.variants[1]!;

    const invM = await inventory.createItem({ sku: "SHIRT-M" });
    const invL = await inventory.createItem({ sku: "SHIRT-L" });
    await kernel.linkRegistry.createLink("link_product_variant_inventory_item", varM.id, invM.id);
    await kernel.linkRegistry.createLink("link_product_variant_inventory_item", varL.id, invL.id);
    await inventory.upsertLevel(invM.id, { locationId: wh.id, stockedQuantity: 10 });
    await inventory.upsertLevel(invL.id, { locationId: wh.id, stockedQuantity: 5 });

    // Customer buys 2x Size M (20,000 MMK)
    const c = await cart.create({ regionId: mm.id, salesChannelId: sc.id, email: "ko@example.com" });
    await cart.addLineItem(c.id, { variantId: varM.id, quantity: 2 });
    const checkout = await kernel.workflows.execute(kernel.coreWorkflows.completeCart, { cartId: c.id });
    const order = checkout.output.order as OrderDTO;

    // 1. Exchange 1x Size M (10,000) for 1x Size L (15,000) -> +5,000 difference payment collection
    const exchRes = await kernel.app.request(`/admin/orders/${order.id}/exchanges`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-zay-role": "super_admin" },
      body: JSON.stringify({
        returnItems: [{ orderItemId: order.items[0]!.id, quantity: 1, reason: "Too tight" }],
        additionalItems: [{ variantId: varL.id, quantity: 1 }],
        note: "Upgrade to Size L",
      }),
    });
    expect(exchRes.status).toBe(201);
    const { exchange } = (await exchRes.json()) as { exchange: OrderExchangeDTO };
    expect(exchange.differenceAmount).toBe(5000);
    expect(exchange.paymentCollectionId).toBeTruthy();
    expect(exchange.fulfillmentId).toBeTruthy();
    expect(exchange.status).toBe("shipped");

    // Replacement variant Size L is reserved cleanly (available 5 -> 4)
    const invLAfter = await inventory.retrieveItem(invL.id);
    expect(invLAfter?.levels[0]?.availableQuantity).toBe(4);

    // Reject returning more than remaining quantity on the same line item
    const overExchange = await kernel.app.request(`/admin/orders/${order.id}/exchanges`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-zay-role": "super_admin" },
      body: JSON.stringify({
        returnItems: [{ orderItemId: order.items[0]!.id, quantity: 2 }],
        additionalItems: [{ variantId: varL.id, quantity: 1 }],
      }),
    });
    expect(overExchange.status).toBe(400);

    // 2. Claim for 1x missing/damaged Size M -> replace claim ships 1x Size M without restocking damaged item
    const claimRes = await kernel.app.request(`/admin/orders/${order.id}/claims`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-zay-role": "super_admin" },
      body: JSON.stringify({
        type: "replace",
        claimItems: [
          {
            orderItemId: order.items[0]!.id,
            quantity: 1,
            reason: "damaged",
            note: "Torn sleeve on arrival",
          },
        ],
        note: "Free replacement shipment",
      }),
    });
    expect(claimRes.status).toBe(201);
    const { claim } = (await claimRes.json()) as { claim: OrderClaimDTO };
    expect(claim.type).toBe("replace");
    expect(claim.status).toBe("resolved");
    expect(claim.fulfillmentId).toBeTruthy();

    // Size M stock had 10 - 2 (initial cart reservation) - 1 (claim replacement reservation) = 7 available
    const invMAfterClaim = await inventory.retrieveItem(invM.id);
    expect(invMAfterClaim?.levels[0]?.availableQuantity).toBe(7);

    // Verify GET endpoints list both exchange and claim
    const listExch = await kernel.app.request(`/admin/orders/${order.id}/exchanges`, {
      headers: { "x-zay-role": "super_admin" },
    });
    expect(((await listExch.json()) as { count: number }).count).toBe(1);

    const listClaims = await kernel.app.request(`/admin/orders/${order.id}/claims`, {
      headers: { "x-zay-role": "super_admin" },
    });
    expect(((await listClaims.json()) as { count: number }).count).toBe(1);

    await kernel.shutdown();
  });
});
