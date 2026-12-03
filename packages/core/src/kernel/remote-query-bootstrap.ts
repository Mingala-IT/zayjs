import type { RemoteQueryEngine } from "@zay/db";
import type { ZayCoreModules } from "./container.js";

export function registerRemoteQueryAdapters(
  remoteQuery: RemoteQueryEngine,
  modules: ZayCoreModules,
): void {
  remoteQuery.registerAdapter({
    module: "product",
    entity: "product",
    embeddedRelations: {
      variants: "product_variant",
    },
    findByIds: async (ids) =>
      (await modules.product.findByIds(ids)) as unknown as Record<string, unknown>[],
    findAll: async (filters) => {
      const listFilters = filters
        ? {
            status:
              typeof filters.status === "string"
                ? (filters.status as "draft" | "proposed" | "published" | "rejected")
                : undefined,
            handle: typeof filters.handle === "string" ? filters.handle : undefined,
            collectionId:
              typeof filters.collectionId === "string" ? filters.collectionId : undefined,
            ids: Array.isArray(filters.ids) ? (filters.ids as string[]) : undefined,
          }
        : undefined;
      return (await modules.product.list(listFilters)) as unknown as Record<
        string,
        unknown
      >[];
    },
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
    module: "region",
    entity: "region",
    findByIds: async (ids) => {
      const all = await modules.region.list();
      const idSet = new Set(ids);
      return all.filter((r) => idSet.has(r.id)) as unknown as Record<string, unknown>[];
    },
    findAll: async () =>
      (await modules.region.list()) as unknown as Record<string, unknown>[],
  });

  remoteQuery.registerAdapter({
    module: "promotion",
    entity: "promotion",
    findByIds: async (ids) => {
      const all = await modules.promotion.list();
      const idSet = new Set(ids);
      return all.filter((p) => idSet.has(p.id)) as unknown as Record<string, unknown>[];
    },
    findAll: async () =>
      (await modules.promotion.list()) as unknown as Record<string, unknown>[],
  });

  remoteQuery.registerAdapter({
    module: "order",
    entity: "order",
    embeddedRelations: {
      items: "order_item",
    },
    findByIds: async (ids) => {
      const results = await Promise.all(ids.map((id) => modules.order.retrieve(id)));
      return results.filter(Boolean) as unknown as Record<string, unknown>[];
    },
    findAll: async () =>
      (await modules.order.list()) as unknown as Record<string, unknown>[],
  });
}
