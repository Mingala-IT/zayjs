"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, CreditCard, Minus, Plus, Tag, Truck } from "lucide-react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { Badge, Button, Card, EmptyState, Field, Input, Skeleton } from "@zay/ui";
import { useCart } from "@/features/cart/hooks/useCart";
import { formatStorePrice } from "@/shared/lib/format";
import { usePlaceOrder } from "../hooks/useCheckout";
import {
  checkoutFormSchema,
  promoCodeFormSchema,
  type CheckoutFormValues,
  type PromoCodeFormValues,
} from "../schemas/checkout.schema";

export function CheckoutView() {
  const { cart, isLoading, updateQuantity, applyPromo } = useCart();
  const placeOrderMutation = usePlaceOrder();

  const checkoutForm = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutFormSchema),
    defaultValues: {
      email: "buyer@zay.local",
      address1: "100 Commerce Way",
      city: "Yangon",
      countryCode: "mm",
    },
  });

  const promoForm = useForm<PromoCodeFormValues>({
    resolver: zodResolver(promoCodeFormSchema),
    defaultValues: { code: "" },
  });

  async function onApplyPromo(vals: PromoCodeFormValues) {
    await applyPromo(vals.code);
    promoForm.reset({ code: "" });
  }

  if (isLoading) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="grid gap-10 lg:grid-cols-12">
          <Card className="space-y-4 lg:col-span-7">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </Card>
          <Card className="space-y-4 lg:col-span-5">
            <Skeleton className="h-6 w-36" />
            <Skeleton className="h-24 w-full" />
          </Card>
        </div>
      </main>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-20">
        <Card>
          <EmptyState
            title="Your bag is empty"
            description="Add items from the catalog before checking out."
            action={
              <Link href="/#catalog">
                <Button>Browse catalog</Button>
              </Link>
            }
          />
        </Card>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <Link
        href="/#catalog"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 transition hover:text-neutral-950"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Continue shopping
      </Link>

      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-950 sm:text-3xl">
          Checkout
        </h1>
        <span className="text-xs text-neutral-500">
          Currency: {cart.currencyCode.toUpperCase()}
        </span>
      </div>

      <div className="mt-6 grid items-start gap-6 sm:mt-8 lg:grid-cols-12 lg:gap-10">
        <form
          onSubmit={checkoutForm.handleSubmit((vals) =>
            placeOrderMutation.mutate(vals),
          )}
          className="space-y-6 lg:col-span-7"
          noValidate
        >
          <Card className="space-y-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-neutral-950 text-xs font-semibold text-white">
                1
              </span>
              <h2 className="text-base font-semibold text-neutral-950">
                Shipping address
              </h2>
            </div>

            <Field
              label="Email"
              required
              error={checkoutForm.formState.errors.email?.message}
            >
              <Input type="email" {...checkoutForm.register("email")} />
            </Field>

            <Field
              label="Street address"
              required
              error={checkoutForm.formState.errors.address1?.message}
            >
              <Input {...checkoutForm.register("address1")} />
            </Field>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field
                label="City"
                required
                error={checkoutForm.formState.errors.city?.message}
              >
                <Input {...checkoutForm.register("city")} />
              </Field>
              <Field
                label="Country code (ISO2)"
                required
                error={checkoutForm.formState.errors.countryCode?.message}
              >
                <Input
                  maxLength={2}
                  {...checkoutForm.register("countryCode")}
                  className="uppercase"
                />
              </Field>
            </div>
          </Card>

          <Card className="space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-neutral-950 text-xs font-semibold text-white">
                2
              </span>
              <h2 className="text-base font-semibold text-neutral-950">
                Delivery &amp; payment
              </h2>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex items-start gap-3 rounded-xl bg-neutral-50 p-3.5">
                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-neutral-600" />
                <div className="text-xs">
                  <p className="font-medium text-neutral-950">Standard delivery</p>
                  <p className="mt-0.5 text-neutral-500">
                    Flat-rate shipping with tracking
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl bg-neutral-50 p-3.5">
                <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-neutral-600" />
                <div className="text-xs">
                  <p className="font-medium text-neutral-950">Manual / Cash on delivery</p>
                  <p className="mt-0.5 text-neutral-500">
                    Authorized immediately, captured on fulfillment
                  </p>
                </div>
              </div>
            </div>

            <Button
              type="submit"
              size="lg"
              disabled={placeOrderMutation.isPending}
              className="mt-2 w-full py-3"
            >
              {placeOrderMutation.isPending
                ? "Placing order..."
                : `Place order · ${formatStorePrice(cart.total, cart.currencyCode)}`}
            </Button>
          </Card>
        </form>

        <Card className="space-y-5 lg:sticky lg:top-24 lg:col-span-5">
          <h2 className="text-base font-semibold text-neutral-950">In your bag</h2>

          <div className="divide-y divide-neutral-100">
            {cart.items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 py-3 text-sm"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-11 w-10 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-[11px] font-semibold text-neutral-600">
                    {item.title.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-medium text-neutral-950">{item.title}</p>
                    <p className="text-xs text-neutral-500">
                      {item.variantTitle ?? "Standard"} ·{" "}
                      {formatStorePrice(item.unitPrice, cart.currencyCode)}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1 rounded-lg bg-neutral-100 p-0.5">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => void updateQuantity(item.id, item.quantity - 1)}
                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-neutral-700 hover:bg-white"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="w-5 text-center text-xs font-semibold tabular-nums">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => void updateQuantity(item.id, item.quantity + 1)}
                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-neutral-700 hover:bg-white"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={promoForm.handleSubmit(onApplyPromo)}
            className="flex items-start gap-2 pt-1"
            noValidate
          >
            <div className="flex-1">
              <Input
                {...promoForm.register("code")}
                placeholder="Promo code (e.g. WELCOME10)"
                className="py-2 text-xs uppercase"
              />
              {promoForm.formState.errors.code && (
                <p className="mt-1 text-xs text-rose-600">
                  {promoForm.formState.errors.code.message}
                </p>
              )}
            </div>
            <Button type="submit" size="sm" variant="secondary" className="h-9 px-4">
              Apply
            </Button>
          </form>

          {cart.promoCodes.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {cart.promoCodes.map((code) => (
                <Badge key={code} variant="success">
                  <Tag className="h-3 w-3" />
                  {code}
                </Badge>
              ))}
            </div>
          )}

          <div className="space-y-2 border-t border-neutral-100 pt-4 text-xs text-neutral-600">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="tabular-nums">
                {formatStorePrice(cart.subtotal, cart.currencyCode)}
              </span>
            </div>
            {cart.discountTotal > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount</span>
                <span className="tabular-nums">
                  -{formatStorePrice(cart.discountTotal, cart.currencyCode)}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Shipping</span>
              <span className="tabular-nums">
                {formatStorePrice(cart.shippingTotal, cart.currencyCode)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Tax</span>
              <span className="tabular-nums">
                {formatStorePrice(cart.taxTotal, cart.currencyCode)}
              </span>
            </div>
            <div className="flex justify-between border-t border-neutral-100 pt-3 text-base font-semibold text-neutral-950">
              <span>Total</span>
              <span className="tabular-nums">
                {formatStorePrice(cart.total, cart.currencyCode)}
              </span>
            </div>
          </div>
        </Card>
      </div>
    </main>
  );
}
