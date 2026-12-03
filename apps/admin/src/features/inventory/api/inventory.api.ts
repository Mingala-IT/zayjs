import type {
  InventoryItemDTO,
  ReservationItemDTO,
  StockLocationDTO,
} from "@zay/types";
import { adminFetch } from "@/shared/api/client";
import type { DeleteResponse } from "@/shared/api/types";

export const inventoryApi = {
  listItems() {
    return adminFetch<{ inventory_items: InventoryItemDTO[] }>("/admin/inventory-items");
  },

  listLocations() {
    return adminFetch<{ stock_locations: StockLocationDTO[] }>("/admin/stock-locations");
  },

  createItem(payload: {
    sku: string | null;
    title: string | null;
    requiresShipping: boolean;
  }) {
    return adminFetch<{ inventory_item: InventoryItemDTO }>("/admin/inventory-items", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  deleteItem(id: string) {
    return adminFetch<DeleteResponse>(`/admin/inventory-items/${id}`, {
      method: "DELETE",
    });
  },

  upsertLevel(
    itemId: string,
    payload: { locationId: string; stockedQuantity: number; incomingQuantity: number },
  ) {
    return adminFetch(`/admin/inventory-items/${itemId}/location-levels`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  adjustLevel(itemId: string, locationId: string, delta: number) {
    return adminFetch(
      `/admin/inventory-items/${itemId}/location-levels/${locationId}`,
      { method: "PATCH", body: JSON.stringify({ delta }) },
    );
  },

  listReservations() {
    return adminFetch<{ reservations: ReservationItemDTO[] }>("/admin/reservations");
  },

  createReservation(payload: {
    inventoryItemId: string;
    locationId: string;
    quantity: number;
    description: string | null;
    allowBackorder: boolean;
  }) {
    return adminFetch("/admin/reservations", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  releaseReservation(id: string) {
    return adminFetch<DeleteResponse>(`/admin/reservations/${id}`, {
      method: "DELETE",
    });
  },
};
