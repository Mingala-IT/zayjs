"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { createIdempotencyKey } from "@zay/js-sdk";
import { useToast } from "@zay/ui";
import { formatOrderNumber } from "@zay/utils";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { accountApi } from "@/features/account/api/account.api";
import { useCart } from "@/features/cart/hooks/useCart";
import { storeQueryKeys } from "@/shared/api/query-keys";
import { getErrorMessage } from "@/shared/lib/format";
import { checkoutApi, type StoreShippingOptionDTO } from "../api/checkout.api";
import type { CheckoutFormValues } from "../schemas/checkout.schema";

export function useCheckoutCustomer() {
  return useQuery({
    queryKey: storeQueryKeys.checkout.customer(),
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
    queryKey: storeQueryKeys.checkout.shippingOptions(params),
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
    queryKey: storeQueryKeys.checkout.paymentProviders(),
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
      toast.error("Unable to update shipping option.", {
        description: getErrorMessage(err),
      });
    },
  });
}

export function usePlaceOrder() {
  const router = useRouter();
  const { toast } = useToast();
  const { cart, clearCart } = useCart();
  const pendingKeyRef = useRef<{ cartId: string; key: string } | null>(null);

  return useMutation({
    mutationFn: async (vars: {
      values: CheckoutFormValues;
      shippingOption?: StoreShippingOptionDTO | null;
    }) => {
      if (!cart) throw new Error("Your cart is empty");
      const { values, shippingOption } = vars;
      if (!pendingKeyRef.current || pendingKeyRef.current.cartId !== cart.id) {
        pendingKeyRef.current = {
          cartId: cart.id,
          key: createIdempotencyKey(`checkout_${cart.id}_`),
        };
      }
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
      return checkoutApi.completeCart(cart.id, pendingKeyRef.current.key);
    },
    onSuccess: (completed) => {
      pendingKeyRef.current = null;
      clearCart();
      toast.success(`Order ${formatOrderNumber(completed.order.displayId)} placed successfully.`);
      router.push(`/orders/${completed.order.id}`);
    },
    onError: (err) => {
      toast.error("Unable to complete checkout.", {
        description: getErrorMessage(err),
      });
    },
  });
}
