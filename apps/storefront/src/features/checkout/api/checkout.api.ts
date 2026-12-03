import type { StoreShippingOptionDTO } from "@zay/js-sdk";
import { getStoreSdk } from "@/shared/api/client";

export type { StoreShippingOptionDTO };

export const checkoutApi = {
  updateCart(
    cartId: string,
    payload: {
      email: string;
      shippingAddress: { address1: string; city: string; countryCode: string };
    },
  ) {
    return getStoreSdk().store.carts.update(cartId, payload, { cache: "no-store" });
  },

  listShippingOptions(params: {
    regionId?: string;
    countryCode?: string;
    subtotal?: number;
  }) {
    return getStoreSdk().store.shippingOptions.list(params, { cache: "no-store" });
  },

  addShippingMethod(
    cartId: string,
    option?: { shippingOptionId?: string; providerId?: string; name?: string },
  ) {
    return getStoreSdk().store.carts.addShippingMethod(cartId, option, {
      cache: "no-store",
    });
  },

  listPaymentProviders() {
    return getStoreSdk().store.payments.listProviders({ cache: "no-store" });
  },

  initiatePaymentSession(cartId: string, providerId?: string) {
    return getStoreSdk().store.carts.initiatePaymentSession(
      cartId,
      { providerId },
      { cache: "no-store" },
    );
  },

  completeCart(cartId: string, idempotencyKey?: string) {
    return getStoreSdk().store.carts.complete(cartId, {
      cache: "no-store",
      idempotencyKey,
    });
  },
};
