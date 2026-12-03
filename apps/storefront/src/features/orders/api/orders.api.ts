import type { OrderDTO } from "@zay/types";
import { STORE_API_URL, storeFetch } from "@/shared/api/client";

export const storeOrdersApi = {
  async fetchOrder(id: string, baseUrl = STORE_API_URL): Promise<OrderDTO | null> {
    try {
      const data = await storeFetch<{ order?: OrderDTO }>(
        `/store/orders/${id}`,
        {},
        baseUrl,
      );
      return data.order ?? null;
    } catch {
      return null;
    }
  },
};
