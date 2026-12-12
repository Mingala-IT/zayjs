export {
  linkApiKeySalesChannel,
  linkCartPaymentCollection,
  linkOrderFulfillment,
  linkOrderPaymentCollection,
  linkProductSalesChannel,
  linkProductVariantInventoryItem,
  linkProductVariantPriceSet,
  linkSalesChannelStockLocation,
  linkStockLocationFulfillmentSet,
} from "../links/core-links";
export * from "./auth";
export * from "./cart";
export * from "./customer";
export * from "./fulfillment";
export * from "./inventory";
export * from "./order";
export * from "./payment";
export * from "./platform";
export * from "./pricing";
export * from "./product";
export * from "./promotion";
export * from "./rbac";
export * from "./region";
export * from "./sales-channel";
export * from "./stock-location";
export * from "./tax";

import { coreLinkTables } from "../links/core-links";
import {
  authTables,
  customerAuthAccounts,
  customerAuthSessions,
  customerAuthUsers,
  customerAuthVerifications,
} from "./auth";
import { cartTables } from "./cart";
import { customerTables } from "./customer";
import { fulfillmentTables } from "./fulfillment";
import { inventoryTables } from "./inventory";
import { orderTables } from "./order";
import { paymentTables } from "./payment";
import { platformTables } from "./platform";
import { pricingTables } from "./pricing";
import { productTables } from "./product";
import { promotionTables } from "./promotion";
import { rbacTables } from "./rbac";
import { regionTables } from "./region";
import { salesChannelTables } from "./sales-channel";
import { stockLocationTables } from "./stock-location";
import { taxTables } from "./tax";

export const allCoreTables = {
  ...rbacTables,
  ...regionTables,
  ...salesChannelTables,
  ...productTables,
  ...pricingTables,
  ...stockLocationTables,
  ...inventoryTables,
  ...customerTables,
  ...authTables,
  customerAuthUsers,
  customerAuthSessions,
  customerAuthAccounts,
  customerAuthVerifications,
  ...promotionTables,
  ...cartTables,
  ...paymentTables,
  ...fulfillmentTables,
  ...taxTables,
  ...orderTables,
  ...platformTables,
  ...coreLinkTables,
};
