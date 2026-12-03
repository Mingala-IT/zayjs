"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useToast } from "@zay/ui";
import { formatOrderNumber } from "@zay/utils";
import { accountApi } from "@/features/account/api/account.api";
import { useCart } from "@/features/cart/hooks/useCart";
import { getErrorMessage } from "@/shared/lib/format";
import { checkoutApi, type StoreShippingOptionDTO } from "../api/checkout.api";
import type { CheckoutFormValues } from "../schemas/checkout.schema";

export function useCheckoutCustomer() {
  return useQuery({
    queryKey: ["storefront", "customer", "checkout"],
    queryFn: accountApi.getCustomerProfile,
  });
}

export function useShippingOptions(params: {
  regionId?: string | null;
  countryCode?: string;
  subtotal?: number;
  enabled: boolean;
}) {
  return useQuery({
    queryKey: [
      "storefront",
      "shipping-options",
      params.regionId,
      params.countryCode,
      params.subtotal,
    ],
    queryFn: () =>
      checkoutApi.listShippingOptions({
        regionId: params.regionId ?? undefined,
        countryCode: params.countryCode?.length === 2 ? params.countryCode : undefined,
        subtotal: params.subtotal,
      }),
    enabled: params.enabled,
  });
}

export function usePaymentProviders() {
  return useQuery({
    queryKey: ["storefront", "payment-providers"],
    queryFn: () => checkoutApi.listPaymentProviders(),
  });
}

export function useSelectShippingOption() {
  const { cartId, syncCart } = useCart();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (option: StoreShippingOptionDTO) => {
      if (!cartId) throw new Error("Your cart is empty");
      const res = await checkoutApi.addShippingMethod(cartId, {
        shippingOptionId: option.id,
        providerId: option.providerId,
        name: option.name,
      });
      return res.cart;
    },
    onSuccess: (nextCart) => {
      syncCart(nextCart);
    },
    onError: (err) => {
      toast({
        type: "error",
        title: "Could not update shipping option",
        description: getErrorMessage(err),
      });
    },
  });
}

export function usePlaceOrder() {
  const router = useRouter();
  const { toast } = useToast();
  const { cart, clearCart } = useCart();

  return useMutation({
    mutationFn: async (vars: {
      values: CheckoutFormValues;
      shippingOption?: StoreShippingOptionDTO | null;
    }) => {
      if (!cart) throw new Error("Your cart is empty");
      const { values, shippingOption } = vars;
      await checkoutApi.updateCart(cart.id, {
        email: values.email,
        shippingAddress: {
          address1: values.address1,
          city: values.city,
          countryCode: values.countryCode.toLowerCase(),
        },
      });
      if (shippingOption) {
        await checkoutApi.addShippingMethod(cart.id, {
          shippingOptionId: shippingOption.id,
          providerId: shippingOption.providerId,
          name: shippingOption.name,
        });
      } else if (cart.shippingMethods.length === 0) {
        await checkoutApi.addShippingMethod(cart.id);
      }
      return checkoutApi.completeCart(cart.id);
    },
    onSuccess: (completed) => {
      clearCart();
      toast({
        type: "success",
        title: `Order ${formatOrderNumber(completed.order.displayId)} placed`,
      });
      router.push(`/orders/${completed.order.id}`);
    },
    onError: (err) => {
      toast({
        type: "error",
        title: "Checkout failed",
        description: getErrorMessage(err),
      });
    },
  });
}
