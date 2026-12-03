export const storeQueryKeys = {
  cart: {
    active: (cartId: string | null) => ["store", "cart", cartId] as const,
    all: () => ["store", "cart"] as const,
  },
} as const;
