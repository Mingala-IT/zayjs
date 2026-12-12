export const storeQueryKeys = {
  cart: {
    active: (cartId: string | null) => ["store", "cart", cartId] as const,
    all: () => ["store", "cart"] as const,
  },
  checkout: {
    customer: () => ["store", "checkout", "customer"] as const,
    shippingOptions: (params: {
      regionId?: string | null;
      countryCode?: string;
      subtotal?: number;
    }) =>
      [
        "store",
        "checkout",
        "shipping-options",
        params.regionId ?? null,
        params.countryCode ?? null,
        params.subtotal ?? null,
      ] as const,
    paymentProviders: () => ["store", "checkout", "payment-providers"] as const,
  },
} as const;
