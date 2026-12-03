"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { formatOrderNumber } from "@zay/types";
import { useToast } from "@zay/ui";
import { useCart } from "@/features/cart/hooks/useCart";
import { getStoreErrorMessage } from "@/shared/lib/format";
import { checkoutApi } from "../api/checkout.api";
import type { CheckoutFormValues } from "../schemas/checkout.schema";

export function usePlaceOrder() {
  const router = useRouter();
  const { toast } = useToast();
  const { cart, clearCart } = useCart();

  return useMutation({
    mutationFn: async (vals: CheckoutFormValues) => {
      if (!cart) throw new Error("Your cart is empty");
      await checkoutApi.updateCart(cart.id, {
        email: vals.email,
        shippingAddress: {
          address1: vals.address1,
          city: vals.city,
          countryCode: vals.countryCode.toLowerCase(),
        },
      });
      if (cart.shippingMethods.length === 0) {
        await checkoutApi.addShippingMethod(cart.id);
      }
      return checkoutApi.completeCart(cart.id);
    },
    onSuccess: (completed) => {
      clearCart();
      toast({ type: "success", title: `Order ${formatOrderNumber(completed.order.displayId)} placed` });
      router.push(`/orders/${completed.order.id}`);
    },
    onError: (err) => {
      toast({
        type: "error",
        title: "Checkout failed",
        description: getStoreErrorMessage(err),
      });
    },
  });
}
