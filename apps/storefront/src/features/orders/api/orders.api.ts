import type { OrderDTO } from "@zay/types";
import { getStoreSdk, STORE_API_URL } from "@/shared/api/client";

export const storeOrdersApi = {
  async fetchOrder(id: string, baseUrl = STORE_API_URL): Promise<OrderDTO | null> {
    try {
      const data = await getStoreSdk(baseUrl).store.orders.retrieve(id, {
        cache: "no-store",
      });
      return data.order ?? null;
    } catch {
      return null;
    }
  },
};
