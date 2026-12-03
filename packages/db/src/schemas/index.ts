export * from "./rbac";
export * from "./region";
export * from "./sales-channel";
export * from "./product";
export * from "./pricing";
export * from "./stock-location";
export * from "./inventory";
export * from "./customer";
export * from "./auth";
export * from "./promotion";
export * from "./cart";
export * from "./payment";
export * from "./fulfillment";
export * from "./tax";
export * from "./order";
export * from "./platform";
export {
  linkProductSalesChannel,
  linkProductVariantPriceSet,
  linkSalesChannelStockLocation,
  linkProductVariantInventoryItem,
  linkCartPaymentCollection,
  linkOrderPaymentCollection,
  linkOrderFulfillment,
  linkApiKeySalesChannel,
  linkStockLocationFulfillmentSet,
} from "../links/core-links";

import { rbacTables } from "./rbac";
import { regionTables } from "./region";
import { salesChannelTables } from "./sales-channel";
import { productTables } from "./product";
import { pricingTables } from "./pricing";
import { stockLocationTables } from "./stock-location";
import { inventoryTables } from "./inventory";
import { customerTables } from "./customer";
import {
  authTables,
  customerAuthAccounts,
  customerAuthSessions,
  customerAuthUsers,
  customerAuthVerifications,
} from "./auth";
import { promotionTables } from "./promotion";
import { cartTables } from "./cart";
import { paymentTables } from "./payment";
import { fulfillmentTables } from "./fulfillment";
import { taxTables } from "./tax";
import { orderTables } from "./order";
import { platformTables } from "./platform";
import { coreLinkTables } from "../links/core-links";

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
