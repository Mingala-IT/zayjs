"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { CartDTO } from "@zay/types";
import { useToast } from "@zay/ui";
import { storeQueryKeys } from "@/shared/api/query-keys";
import { getStoreErrorMessage } from "@/shared/lib/format";
import {
  cartApi,
  CART_STORAGE_KEY,
  REGION_STORAGE_KEY,
} from "../api/cart.api";

interface CartContextValue {
  cart: CartDTO | null;
  cartId: string | null;
  isLoading: boolean;
  drawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  itemCount: number;
  addToCart: (vars: { variantId: string; regionId: string; quantity?: number }) => Promise<void>;
  isAdding: boolean;
  updateQuantity: (lineId: string, quantity: number) => Promise<void>;
  applyPromo: (code: string) => Promise<void>;
  syncCart: (nextCart: CartDTO) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [cartId, setCartId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    setCartId(window.localStorage.getItem(CART_STORAGE_KEY));
  }, []);

  const cartQuery = useQuery({
    queryKey: storeQueryKeys.cart.active(cartId),
    queryFn: async () => {
      if (!cartId) return null;
      try {
        const res = await cartApi.retrieve(cartId);
        return res.cart;
      } catch {
        window.localStorage.removeItem(CART_STORAGE_KEY);
        setCartId(null);
        return null;
      }
    },
    enabled: Boolean(cartId),
  });

  const setCartCache = useCallback(
    (nextCart: CartDTO) => {
      queryClient.setQueryData(storeQueryKeys.cart.active(nextCart.id), nextCart);
    },
    [queryClient],
  );

  const addMutation = useMutation({
    mutationFn: async (vars: {
      variantId: string;
      regionId: string;
      quantity?: number;
    }) => {
      let activeCartId = window.localStorage.getItem(CART_STORAGE_KEY);
      const savedRegion = window.localStorage.getItem(REGION_STORAGE_KEY);

      if (!activeCartId || savedRegion !== vars.regionId) {
        const created = await cartApi.create(vars.regionId);
        activeCartId = created.cart.id;
        window.localStorage.setItem(CART_STORAGE_KEY, activeCartId);
        window.localStorage.setItem(REGION_STORAGE_KEY, vars.regionId);
        setCartId(activeCartId);
      }

      const res = await cartApi.addLineItem(
        activeCartId,
        vars.variantId,
        vars.quantity ?? 1,
      );
      return res.cart;
    },
    onSuccess: (nextCart) => {
      setCartId(nextCart.id);
      setCartCache(nextCart);
      setDrawerOpen(true);
      toast({ type: "success", title: "Added to cart" });
    },
    onError: (err) => {
      toast({
        type: "error",
        title: "Could not add to cart",
        description: getStoreErrorMessage(err),
      });
    },
  });

  const qtyMutation = useMutation({
    mutationFn: async (vars: { lineId: string; quantity: number }) => {
      if (!cartId) throw new Error("No active cart");
      const res =
        vars.quantity <= 0
          ? await cartApi.removeLineItem(cartId, vars.lineId)
          : await cartApi.updateLineItem(cartId, vars.lineId, vars.quantity);
      return res.cart;
    },
    onSuccess: (nextCart) => setCartCache(nextCart),
    onError: (err) =>
      toast({
        type: "error",
        title: "Could not update quantity",
        description: getStoreErrorMessage(err),
      }),
  });

  const promoMutation = useMutation({
    mutationFn: async (code: string) => {
      if (!cartId) throw new Error("No active cart");
      const res = await cartApi.applyPromo(cartId, code.trim());
      return res.cart;
    },
    onSuccess: (nextCart) => {
      setCartCache(nextCart);
      toast({ type: "success", title: "Promo code applied" });
    },
    onError: (err) =>
      toast({
        type: "error",
        title: "Invalid promo code",
        description: getStoreErrorMessage(err),
      }),
  });

  const clearCart = useCallback(() => {
    window.localStorage.removeItem(CART_STORAGE_KEY);
    setCartId(null);
    queryClient.removeQueries({ queryKey: storeQueryKeys.cart.all() });
  }, [queryClient]);

  const cart = cartQuery.data ?? null;
  const itemCount = useMemo(
    () => (cart?.items ?? []).reduce((sum, item) => sum + item.quantity, 0),
    [cart],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      cart,
      cartId,
      isLoading: Boolean(cartId) && cartQuery.isLoading,
      drawerOpen,
      openDrawer: () => setDrawerOpen(true),
      closeDrawer: () => setDrawerOpen(false),
      itemCount,
      addToCart: async (vars) => {
        await addMutation.mutateAsync(vars);
      },
      isAdding: addMutation.isPending,
      updateQuantity: async (lineId, quantity) => {
        await qtyMutation.mutateAsync({ lineId, quantity });
      },
      applyPromo: async (code) => {
        await promoMutation.mutateAsync(code);
      },
      syncCart: setCartCache,
      clearCart,
    }),
    [
      addMutation,
      cart,
      cartId,
      cartQuery.isLoading,
      clearCart,
      drawerOpen,
      itemCount,
      promoMutation,
      qtyMutation,
      setCartCache,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
