import type { CartDTO } from "@zay/types";
import { storeFetch } from "@/shared/api/client";

export const CART_STORAGE_KEY = "zay_store_cart_id";
export const REGION_STORAGE_KEY = "zay_store_region_id";

export const cartApi = {
  retrieve(cartId: string) {
    return storeFetch<{ cart: CartDTO }>(`/store/carts/${cartId}`);
  },

  create(regionId: string) {
    return storeFetch<{ cart: CartDTO }>("/store/carts", {
      method: "POST",
      body: JSON.stringify({ regionId }),
    });
  },

  addLineItem(cartId: string, variantId: string, quantity = 1) {
    return storeFetch<{ cart: CartDTO }>(`/store/carts/${cartId}/line-items`, {
      method: "POST",
      body: JSON.stringify({ variantId, quantity }),
    });
  },

  updateLineItem(cartId: string, lineId: string, quantity: number) {
    return storeFetch<{ cart: CartDTO }>(
      `/store/carts/${cartId}/line-items/${lineId}`,
      {
        method: "PATCH",
        body: JSON.stringify({ quantity }),
      },
    );
  },

  removeLineItem(cartId: string, lineId: string) {
    return storeFetch<{ cart: CartDTO }>(
      `/store/carts/${cartId}/line-items/${lineId}`,
      { method: "DELETE" },
    );
  },

  applyPromo(cartId: string, code: string) {
    return storeFetch<{ cart: CartDTO }>(`/store/carts/${cartId}/promotions`, {
      method: "POST",
      body: JSON.stringify({ code }),
    });
  },
};
