import type { RemoteQueryEngine } from "@zay/db/internal";
import type { ZayCoreModules } from "./container.js";

/**
 * Adapts strongly-typed domain entity arrays to the generic remote-query record shape
 * without repeating double type assertions across every adapter.
 */
function toRemoteRecords<T extends object>(items: readonly T[]): Record<string, unknown>[] {
  return items as unknown as Record<string, unknown>[];
}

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
    findByIds: async (ids) => toRemoteRecords(await modules.product.findByIds(ids)),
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
      return toRemoteRecords(await modules.product.list(listFilters));
    },
  });

  remoteQuery.registerAdapter({
    module: "product",
    entity: "product_variant",
    findByIds: async (ids) => toRemoteRecords(await modules.product.findVariantsByIds(ids)),
    findAll: async () => {
      const allProducts = await modules.product.list();
      return toRemoteRecords(allProducts.flatMap((product) => product.variants));
    },
  });

  remoteQuery.registerAdapter({
    module: "sales_channel",
    entity: "sales_channel",
    findByIds: async (ids) => toRemoteRecords(await modules.salesChannel.findByIds(ids)),
    findAll: async () => toRemoteRecords(await modules.salesChannel.list()),
  });

  remoteQuery.registerAdapter({
    module: "pricing",
    entity: "price_set",
    findByIds: async (ids) => toRemoteRecords(await modules.pricing.findPriceSetsByIds(ids)),
    findAll: async () => [],
  });

  remoteQuery.registerAdapter({
    module: "stock_location",
    entity: "stock_location",
    findByIds: async (ids) => toRemoteRecords(await modules.stockLocation.findByIds(ids)),
    findAll: async () => toRemoteRecords(await modules.stockLocation.list()),
  });

  remoteQuery.registerAdapter({
    module: "inventory",
    entity: "inventory_item",
    findByIds: async (ids) => toRemoteRecords(await modules.inventory.findItemsByIds(ids)),
    findAll: async () => toRemoteRecords(await modules.inventory.listItems()),
  });

  remoteQuery.registerAdapter({
    module: "customer",
    entity: "customer",
    findByIds: async (ids) => toRemoteRecords(await modules.customer.findByIds(ids)),
    findAll: async () => toRemoteRecords(await modules.customer.list()),
  });

  remoteQuery.registerAdapter({
    module: "payment",
    entity: "payment_collection",
    findByIds: async (ids) => toRemoteRecords(await modules.payment.findCollectionsByIds(ids)),
    findAll: async () => [],
  });

  remoteQuery.registerAdapter({
    module: "fulfillment",
    entity: "fulfillment",
    findByIds: async (ids) => toRemoteRecords(await modules.fulfillment.findByIds(ids)),
    findAll: async () => [],
  });

  remoteQuery.registerAdapter({
    module: "region",
    entity: "region",
    findByIds: async (ids) => {
      const allRegions = await modules.region.list();
      const idSet = new Set(ids);
      return toRemoteRecords(allRegions.filter((region) => idSet.has(region.id)));
    },
    findAll: async () => toRemoteRecords(await modules.region.list()),
  });

  remoteQuery.registerAdapter({
    module: "promotion",
    entity: "promotion",
    findByIds: async (ids) => {
      const allPromotions = await modules.promotion.list();
      const idSet = new Set(ids);
      return toRemoteRecords(allPromotions.filter((promotion) => idSet.has(promotion.id)));
    },
    findAll: async () => toRemoteRecords(await modules.promotion.list()),
  });

  remoteQuery.registerAdapter({
    module: "order",
    entity: "order",
    embeddedRelations: {
      items: "order_item",
    },
    findByIds: async (ids) => {
      const results = await Promise.all(ids.map((id) => modules.order.retrieve(id)));
      return toRemoteRecords(
        results.filter((order): order is NonNullable<typeof order> => Boolean(order)),
      );
    },
    findAll: async () => toRemoteRecords(await modules.order.list()),
  });
}
