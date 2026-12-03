import { defineLink } from "./define-link";

/**
 * Official cross-module link definitions (0 cross-module SQL FKs across all 10 domains).
 */
export const productSalesChannelLink = defineLink(
  { module: "product", entity: "product" },
  { module: "sales_channel", entity: "sales_channel" },
  { isList: true },
);

export const variantPriceSetLink = defineLink(
  { module: "product", entity: "product_variant" },
  { module: "pricing", entity: "price_set" },
  { isList: false },
);

export const salesChannelStockLocationLink = defineLink(
  { module: "sales_channel", entity: "sales_channel" },
  { module: "stock_location", entity: "stock_location" },
  { isList: true },
);

export const variantInventoryItemLink = defineLink(
  { module: "product", entity: "product_variant" },
  { module: "inventory", entity: "inventory_item" },
  { isList: false },
);

export const cartPaymentCollectionLink = defineLink(
  { module: "cart", entity: "cart" },
  { module: "payment", entity: "payment_collection" },
  { isList: false },
);

export const orderPaymentCollectionLink = defineLink(
  { module: "order", entity: "order" },
  { module: "payment", entity: "payment_collection" },
  { isList: true },
);

export const orderFulfillmentLink = defineLink(
  { module: "order", entity: "order" },
  { module: "fulfillment", entity: "fulfillment" },
  { isList: true },
);

export const apiKeySalesChannelLink = defineLink(
  { module: "platform", entity: "api_key" },
  { module: "sales_channel", entity: "sales_channel" },
  { isList: true },
);

export const stockLocationFulfillmentSetLink = defineLink(
  { module: "stock_location", entity: "stock_location" },
  { module: "fulfillment", entity: "fulfillment_set" },
  { isList: true },
);

export const coreLinks = [
  productSalesChannelLink,
  variantPriceSetLink,
  salesChannelStockLocationLink,
  variantInventoryItemLink,
  cartPaymentCollectionLink,
  orderPaymentCollectionLink,
  orderFulfillmentLink,
  apiKeySalesChannelLink,
  stockLocationFulfillmentSetLink,
];

export const linkProductSalesChannel = productSalesChannelLink.table;
export const linkProductVariantPriceSet = variantPriceSetLink.table;
export const linkSalesChannelStockLocation = salesChannelStockLocationLink.table;
export const linkProductVariantInventoryItem = variantInventoryItemLink.table;
export const linkCartPaymentCollection = cartPaymentCollectionLink.table;
export const linkOrderPaymentCollection = orderPaymentCollectionLink.table;
export const linkOrderFulfillment = orderFulfillmentLink.table;
export const linkApiKeySalesChannel = apiKeySalesChannelLink.table;
export const linkStockLocationFulfillmentSet = stockLocationFulfillmentSetLink.table;

export const coreLinkTables = {
  linkProductSalesChannel,
  linkProductVariantPriceSet,
  linkSalesChannelStockLocation,
  linkProductVariantInventoryItem,
  linkCartPaymentCollection,
  linkOrderPaymentCollection,
  linkOrderFulfillment,
  linkApiKeySalesChannel,
  linkStockLocationFulfillmentSet,
};
