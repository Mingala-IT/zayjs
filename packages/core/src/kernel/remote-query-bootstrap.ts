import type { RemoteQueryEngine } from "@zay/db";
import type { ZayCoreModules } from "./container.js";

export function registerRemoteQueryAdapters(
  remoteQuery: RemoteQueryEngine,
  modules: ZayCoreModules,
): void {
  remoteQuery.registerAdapter({
    module: "product",
    entity: "product",
    findByIds: async (ids) =>
      (await modules.product.findByIds(ids)) as unknown as Record<string, unknown>[],
    findAll: async () =>
      (await modules.product.list()) as unknown as Record<string, unknown>[],
  });

  remoteQuery.registerAdapter({
    module: "product",
    entity: "product_variant",
    findByIds: async (ids) =>
      (await modules.product.findVariantsByIds(ids)) as unknown as Record<
        string,
        unknown
      >[],
    findAll: async () => {
      const allProducts = await modules.product.list();
      return allProducts.flatMap((p) => p.variants) as unknown as Record<
        string,
        unknown
      >[];
    },
  });

  remoteQuery.registerAdapter({
    module: "sales_channel",
    entity: "sales_channel",
    findByIds: async (ids) =>
      (await modules.salesChannel.findByIds(ids)) as unknown as Record<string, unknown>[],
    findAll: async () =>
      (await modules.salesChannel.list()) as unknown as Record<string, unknown>[],
  });

  remoteQuery.registerAdapter({
    module: "pricing",
    entity: "price_set",
    findByIds: async (ids) =>
      (await modules.pricing.findPriceSetsByIds(ids)) as unknown as Record<
        string,
        unknown
      >[],
    findAll: async () => [],
  });

  remoteQuery.registerAdapter({
    module: "stock_location",
    entity: "stock_location",
    findByIds: async (ids) =>
      (await modules.stockLocation.findByIds(ids)) as unknown as Record<
        string,
        unknown
      >[],
    findAll: async () =>
      (await modules.stockLocation.list()) as unknown as Record<string, unknown>[],
  });

  remoteQuery.registerAdapter({
    module: "inventory",
    entity: "inventory_item",
    findByIds: async (ids) =>
      (await modules.inventory.findItemsByIds(ids)) as unknown as Record<
        string,
        unknown
      >[],
    findAll: async () =>
      (await modules.inventory.listItems()) as unknown as Record<string, unknown>[],
  });

  remoteQuery.registerAdapter({
    module: "customer",
    entity: "customer",
    findByIds: async (ids) =>
      (await modules.customer.findByIds(ids)) as unknown as Record<string, unknown>[],
    findAll: async () =>
      (await modules.customer.list()) as unknown as Record<string, unknown>[],
  });

  remoteQuery.registerAdapter({
    module: "payment",
    entity: "payment_collection",
    findByIds: async (ids) =>
      (await modules.payment.findCollectionsByIds(ids)) as unknown as Record<
        string,
        unknown
      >[],
    findAll: async () => [],
  });

  remoteQuery.registerAdapter({
    module: "fulfillment",
    entity: "fulfillment",
    findByIds: async (ids) =>
      (await modules.fulfillment.findByIds(ids)) as unknown as Record<string, unknown>[],
    findAll: async () => [],
  });

  remoteQuery.registerAdapter({
    module: "order",
    entity: "order",
    findByIds: async (ids) => {
      const results = await Promise.all(ids.map((id) => modules.order.retrieve(id)));
      return results.filter(Boolean) as unknown as Record<string, unknown>[];
    },
    findAll: async () =>
      (await modules.order.list()) as unknown as Record<string, unknown>[],
  });
}
