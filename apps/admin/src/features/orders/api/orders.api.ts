import type {
  FulfillmentDTO,
  OrderDTO,
  OrderEventDTO,
  StockLocationDTO,
} from "@zay/types";
import { adminFetch, buildQueryString } from "@/shared/api/client";

export interface OrdersListParams {
  q?: string;
  paymentStatus?: string;
  limit?: number;
  offset?: number;
}

export const ordersApi = {
  list(params: OrdersListParams = {}) {
    const qs = buildQueryString({
      limit: params.limit ?? 15,
      offset: params.offset ?? 0,
      q: params.q,
      payment_status: params.paymentStatus,
    });
    return adminFetch<{ orders: OrderDTO[]; count: number }>(`/admin/orders${qs}`);
  },

  retrieve(id: string) {
    return adminFetch<{ order: OrderDTO }>(`/admin/orders/${id}`);
  },

  listEvents(id: string) {
    return adminFetch<{ events: OrderEventDTO[]; count: number }>(
      `/admin/orders/${id}/events`,
    );
  },

  addNote(id: string, message: string) {
    return adminFetch<{ event: OrderEventDTO }>(`/admin/orders/${id}/notes`, {
      method: "POST",
      body: JSON.stringify({ message }),
    });
  },

  capture(id: string) {
    return adminFetch<{ order: OrderDTO }>(`/admin/orders/${id}/capture`, {
      method: "POST",
    });
  },

  refund(id: string, payload: { amount: number; reason: string }) {
    return adminFetch<{ order: OrderDTO }>(`/admin/orders/${id}/refund`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  createFulfillment(
    id: string,
    payload: {
      providerId: string;
      locationId: string | null;
      items: Array<{ orderItemId: string; quantity: number }>;
    },
  ) {
    return adminFetch<{ order: OrderDTO }>(`/admin/orders/${id}/fulfillments`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  shipFulfillment(
    orderId: string,
    fulfillmentId: string,
    payload: { trackingNumber?: string },
  ) {
    return adminFetch<{ order: OrderDTO; fulfillment: FulfillmentDTO }>(
      `/admin/orders/${orderId}/fulfillments/${fulfillmentId}/ship`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
  },

  deliverFulfillment(orderId: string, fulfillmentId: string) {
    return adminFetch<{ order: OrderDTO; fulfillment: FulfillmentDTO }>(
      `/admin/orders/${orderId}/fulfillments/${fulfillmentId}/deliver`,
      { method: "POST" },
    );
  },

  cancelFulfillment(orderId: string, fulfillmentId: string) {
    return adminFetch<{ order: OrderDTO; fulfillment: FulfillmentDTO }>(
      `/admin/orders/${orderId}/fulfillments/${fulfillmentId}/cancel`,
      { method: "POST" },
    );
  },

  cancel(id: string, reason = "Canceled by operator") {
    return adminFetch<{ order: OrderDTO }>(`/admin/orders/${id}/cancel`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  },

  listStockLocations() {
    return adminFetch<{ stock_locations: StockLocationDTO[] }>(
      "/admin/stock-locations",
    );
  },
};
