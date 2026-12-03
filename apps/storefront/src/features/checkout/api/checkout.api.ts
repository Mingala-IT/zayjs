import type { CartDTO, OrderDTO } from "@zay/types";
import { storeFetch } from "@/shared/api/client";

export const checkoutApi = {
  updateCart(
    cartId: string,
    payload: {
      email: string;
      shippingAddress: { address1: string; city: string; countryCode: string };
    },
  ) {
    return storeFetch<{ cart: CartDTO }>(`/store/carts/${cartId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  addShippingMethod(cartId: string) {
    return storeFetch<{ cart: CartDTO }>(`/store/carts/${cartId}/shipping-methods`, {
      method: "POST",
      body: JSON.stringify({
        providerId: "flat-rate",
        name: "Standard Shipping",
      }),
    });
  },

  completeCart(cartId: string) {
    return storeFetch<{ order: OrderDTO }>(`/store/carts/${cartId}/complete`, {
      method: "POST",
    });
  },
};
