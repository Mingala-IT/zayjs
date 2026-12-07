import { adminSdk } from "@/shared/api/client";

export interface OrdersListParams {
  q?: string;
  paymentStatus?: string;
  limit?: number;
  offset?: number;
}

export const ordersApi = {
  list(params: OrdersListParams = {}) {
    return adminSdk.admin.orders.list({
      limit: params.limit ?? 15,
      offset: params.offset ?? 0,
      q: params.q,
      payment_status: params.paymentStatus,
    });
  },

  retrieve(id: string) {
    return adminSdk.admin.orders.retrieve(id);
  },

  listEvents(id: string) {
    return adminSdk.admin.orders.listEvents(id);
  },

  addNote(id: string, message: string) {
    return adminSdk.admin.orders.addNote(id, { message });
  },

  capture(id: string) {
    return adminSdk.admin.orders.capturePayment(id);
  },

  refund(id: string, payload: { amount: number; reason: string }) {
    return adminSdk.admin.orders.refund(id, payload);
  },

  createFulfillment(
    id: string,
    payload: {
      providerId: string;
      locationId: string | null;
      items: Array<{ orderItemId: string; quantity: number }>;
    },
  ) {
    return adminSdk.admin.orders.createFulfillment(id, payload);
  },

  shipFulfillment(orderId: string, fulfillmentId: string, payload: { trackingNumber?: string }) {
    return adminSdk.admin.orders.shipFulfillment(orderId, fulfillmentId, payload);
  },

  deliverFulfillment(orderId: string, fulfillmentId: string) {
    return adminSdk.admin.orders.deliverFulfillment(orderId, fulfillmentId);
  },

  cancelFulfillment(orderId: string, fulfillmentId: string) {
    return adminSdk.admin.orders.cancelFulfillment(orderId, fulfillmentId);
  },

  cancel(id: string, reason = "Canceled by operator") {
    return adminSdk.admin.orders.cancel(id, { reason });
  },

  listStockLocations() {
    return adminSdk.admin.inventory.listLocations();
  },
};
