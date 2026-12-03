import type { PriceListDTO, PriceListStatus, PriceListType } from "@zay/types";
import { adminFetch } from "@/shared/api/client";
import type { DeleteResponse } from "@/shared/api/types";

export const priceListsApi = {
  list() {
    return adminFetch<{ price_lists: PriceListDTO[] }>("/admin/price-lists");
  },

  retrieve(id: string) {
    return adminFetch<{ price_list: PriceListDTO }>(`/admin/price-lists/${id}`);
  },

  create(payload: {
    title: string;
    description: string | null;
    type: PriceListType;
    status: PriceListStatus;
    startsAt: string | null;
    endsAt: string | null;
  }) {
    return adminFetch<{ price_list: PriceListDTO }>("/admin/price-lists", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateStatus(id: string, status: PriceListStatus) {
    return adminFetch<{ price_list: PriceListDTO }>(`/admin/price-lists/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },

  addPrices(
    id: string,
    prices: Array<{ priceSetId: string; currencyCode: string; amount: number }>,
  ) {
    return adminFetch<{ price_list: PriceListDTO }>(`/admin/price-lists/${id}/prices`, {
      method: "POST",
      body: JSON.stringify({ prices }),
    });
  },

  delete(id: string) {
    return adminFetch<DeleteResponse>(`/admin/price-lists/${id}`, { method: "DELETE" });
  },
};
