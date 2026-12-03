import type { CartDTO, OrderDTO } from "@zay/types";
import { storeFetch } from "@/shared/api/client";

export interface StoreShippingOptionDTO {
  id: string;
  providerId: string;
  name: string;
  amount: number;
  currencyCode: string;
  estimatedDays: number | null;
}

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

  listShippingOptions(params: {
    regionId?: string;
    countryCode?: string;
    subtotal?: number;
  }) {
    const qs = new URLSearchParams();
    if (params.regionId) qs.set("region_id", params.regionId);
    if (params.countryCode) qs.set("country_code", params.countryCode.toLowerCase());
    if (params.subtotal !== undefined) qs.set("subtotal", String(params.subtotal));
    const query = qs.toString();
    return storeFetch<{ shipping_options: StoreShippingOptionDTO[]; count: number }>(
      `/store/shipping-options${query ? `?${query}` : ""}`,
    );
  },

  addShippingMethod(
    cartId: string,
    option?: { shippingOptionId?: string; providerId?: string; name?: string },
  ) {
    return storeFetch<{ cart: CartDTO }>(`/store/carts/${cartId}/shipping-methods`, {
      method: "POST",
      body: JSON.stringify({
        shippingOptionId: option?.shippingOptionId,
        providerId: option?.providerId ?? "flat-rate",
        name: option?.name ?? "Standard Shipping",
      }),
    });
  },

  completeCart(cartId: string) {
    return storeFetch<{ order: OrderDTO }>(`/store/carts/${cartId}/complete`, {
      method: "POST",
    });
  },
};
