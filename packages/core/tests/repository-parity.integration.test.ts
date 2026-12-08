import {
  cartPaymentCollectionLink,
  LinkRegistry,
  PostgresCustomerRepository,
  PostgresInventoryRepository,
  PostgresLinkStore,
  PostgresProductRepository,
  PostgresPromotionRepository,
  PostgresRegionRepository,
  PostgresSalesChannelRepository,
  PostgresStockLocationRepository,
  productSalesChannelLink,
} from "@zay/db/internal";
import { describe, expect, it } from "vitest";
import { createTestDbClient } from "./helpers/test-db.js";

describe("Postgres Repository Soft-Delete Semantics & Concurrent-Safe Links", () => {
  it("stamps deletedAt in PostgresProductRepository across products, variants, collections, and categories while preserving handle uniqueness", async () => {
    const { db } = await createTestDbClient();
    const repo = new PostgresProductRepository(db);

    const col = await repo.createCollection({ title: "Summer", handle: "summer" });
    const cat = await repo.createCategory({ name: "Teas", handle: "teas" });
    const prod = await repo.create({
      title: "Myanmar Green Tea",
      handle: "myanmar-green-tea",
      collectionId: col.id,
      variants: [
        { title: "100g", sku: "MGT-100" },
        { title: "250g", sku: "MGT-250" },
      ],
    });

    // Soft-delete one variant — hidden from product hydration and variant lookups
    const varToDelete = prod.variants[0]!;
    expect(await repo.deleteVariant(prod.id, varToDelete.id)).toBe(true);
    expect(await repo.deleteVariant(prod.id, varToDelete.id)).toBe(false);

    const refreshed = await repo.findById(prod.id);
    expect(refreshed?.variants.map((v) => v.id)).toEqual([prod.variants[1]!.id]);
    expect(await repo.findVariantsByIds([varToDelete.id, prod.variants[1]!.id])).toHaveLength(1);

    // Soft-delete product — hidden from active reads, repeat returns false, yet unique handle stays reserved
    expect(await repo.softDelete(prod.id)).toBe(true);
    expect(await repo.softDelete(prod.id)).toBe(false);
    expect(await repo.findById(prod.id)).toBeNull();
    expect(await repo.list()).toHaveLength(0);
    expect(await repo.update(prod.id, { title: "Should fail" })).toBeNull();
    expect(await repo.hasHandle("product", "myanmar-green-tea")).toBe(true);

    // Soft-delete collection & category — repeat delete returns false, handles remain reserved
    expect(await repo.deleteCollection(col.id)).toBe(true);
    expect(await repo.deleteCollection(col.id)).toBe(false);
    expect(await repo.listCollections()).toHaveLength(0);
    expect(await repo.hasHandle("collection", "summer")).toBe(true);

    expect(await repo.deleteCategory(cat.id)).toBe(true);
    expect(await repo.deleteCategory(cat.id)).toBe(false);
    expect(await repo.listCategories()).toHaveLength(0);
    expect(await repo.hasHandle("category", "teas")).toBe(true);
  });

  it("enforces softDelete semantics in SalesChannel, Region, Promotion, StockLocation, Customer, and Inventory Postgres repositories", async () => {
    const { db } = await createTestDbClient();
    const scRepo = new PostgresSalesChannelRepository(db);
    const sc = await scRepo.create({ name: "Web", isDefault: true });
    expect(await scRepo.softDelete(sc.id)).toBe(true);
    expect(await scRepo.softDelete(sc.id)).toBe(false);
    expect(await scRepo.findDefault()).toBeNull();
    expect(await scRepo.list()).toHaveLength(0);

    const regRepo = new PostgresRegionRepository(db);
    const reg = await regRepo.create({
      name: "ASEAN",
      currencyCode: "mmk",
      taxInclusive: true,
      automaticTaxes: true,
      paymentProviderIds: ["manual"],
      fulfillmentProviderIds: ["flat-rate"],
      countries: [{ iso2: "mm", name: "Myanmar" }],
    });
    expect(await regRepo.softDelete(reg.id)).toBe(true);
    expect(await regRepo.softDelete(reg.id)).toBe(false);
    expect(await regRepo.findById(reg.id)).toBeNull();

    const promoRepo = new PostgresPromotionRepository(db);
    const promo = await promoRepo.create({
      code: "ZAY10",
      valueType: "percentage",
      value: 10,
    });
    expect(await promoRepo.softDelete(promo.id)).toBe(true);
    expect(await promoRepo.softDelete(promo.id)).toBe(false);
    expect(await promoRepo.findByCode("ZAY10")).toBeNull();

    const locRepo = new PostgresStockLocationRepository(db);
    const loc = await locRepo.create({ name: "Yangon Hub" });
    expect(await locRepo.softDelete(loc.id)).toBe(true);
    expect(await locRepo.softDelete(loc.id)).toBe(false);
    expect(await locRepo.findById(loc.id)).toBeNull();

    const custRepo = new PostgresCustomerRepository(db);
    const cust = await custRepo.create({ email: "aye@example.com", firstName: "Aye" });
    const addr = await custRepo.addAddress(cust.id, {
      address1: "123 Pyay Rd",
      city: "Yangon",
      countryCode: "mm",
    });
    expect(await custRepo.deleteAddress(cust.id, addr.id)).toBe(true);
    expect(await custRepo.deleteAddress(cust.id, addr.id)).toBe(false);
    expect((await custRepo.findById(cust.id))?.addresses).toHaveLength(0);
    expect(await custRepo.softDelete(cust.id)).toBe(true);
    expect(await custRepo.softDelete(cust.id)).toBe(false);
    expect(await custRepo.findByEmail("aye@example.com")).toBeNull();

    const invRepo = new PostgresInventoryRepository(db);
    const item = await invRepo.createItem({ sku: "SKU-1" });
    await invRepo.upsertLevel(item.id, { locationId: loc.id, stockedQuantity: 10 });
    const res = await invRepo.createReservation({
      inventoryItemId: item.id,
      locationId: loc.id,
      quantity: 4,
    });
    expect(await invRepo.deleteReservation(res.id)).toBe(true);
    expect(await invRepo.deleteReservation(res.id)).toBe(false);
    expect(await invRepo.listReservations({ inventoryItemId: item.id })).toHaveLength(0);
    const updatedItem = await invRepo.findItemById(item.id);
    expect(updatedItem?.levels[0]?.availableQuantity).toBe(10);
  });

  it("handles concurrent LinkRegistry creates, soft-deleted reactivation, and isList: false transitions", async () => {
    const { db } = await createTestDbClient();
    const manyLink = productSalesChannelLink;
    const oneLink = cartPaymentCollectionLink;

    const registry = new LinkRegistry(new PostgresLinkStore(db));
    registry.register(manyLink);
    registry.register(oneLink);

    // Concurrent creates on same pair deduplicate cleanly
    const [r1, r2, r3] = await Promise.all([
      registry.createLink(manyLink, "prod_1", "sc_1", { rank: 1 }),
      registry.createLink(manyLink, "prod_1", "sc_1"),
      registry.createLink(manyLink, "prod_1", "sc_1"),
    ]);
    expect(r1.id).toBe(r2.id);
    expect(r2.id).toBe(r3.id);

    // Dismiss and recreate reactivates the original link record cleanly
    expect(await registry.dismissLink(manyLink, "prod_1", "sc_1")).toBe(true);
    const reactivated = await registry.createLink(manyLink, "prod_1", "sc_1", {
      restored: true,
    });
    expect(reactivated.id).toBe(r1.id);
    expect(reactivated.deletedAt).toBeNull();
    expect(reactivated.metadata).toEqual({ restored: true });

    // Single-target link (isList: false) dismisses prior rightId automatically
    await registry.createLink(oneLink, "cart_1", "paycol_old");
    await registry.createLink(oneLink, "cart_1", "paycol_new");
    const { map } = await registry.findLinkedIds("cart", "payment_collection", ["cart_1"]);
    expect(map.get("cart_1")).toEqual(["paycol_new"]);
  });
});
