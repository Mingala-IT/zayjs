"use client";

import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import Link from "next/link";
import { Button, Drawer, EmptyState } from "@zay/ui";
import { formatStorePrice } from "@/shared/lib/format";
import { useCart } from "../hooks/useCart";

export function CartDrawer() {
  const { cart, drawerOpen, closeDrawer, itemCount, updateQuantity } = useCart();
  const items = cart?.items ?? [];

  return (
    <Drawer
      open={drawerOpen}
      onClose={closeDrawer}
      title={`Shopping Bag (${itemCount})`}
      description={
        itemCount === 0
          ? "Your bag is currently empty."
          : "Shipping and promo codes calculated at checkout."
      }
      width="max-w-md"
      footer={
        items.length > 0 && cart ? (
          <div className="w-full space-y-3">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-medium text-neutral-500">Subtotal</span>
              <span className="text-base font-semibold tabular-nums text-neutral-950">
                {formatStorePrice(cart.subtotal, cart.currencyCode)}
              </span>
            </div>
            <Link href="/checkout" onClick={closeDrawer} className="block w-full">
              <Button size="lg" className="w-full">
                Proceed to checkout
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        ) : undefined
      }
    >
      {items.length === 0 ? (
        <EmptyState
          title="Your bag is empty"
          description="Explore the catalog to add essentials to your bag."
          action={
            <Button variant="secondary" onClick={closeDrawer}>
              <ShoppingBag className="h-4 w-4" />
              Continue shopping
            </Button>
          }
        />
      ) : (
        <div className="divide-y divide-neutral-100">
          {items.map((item) => (
            <div key={item.id} className="flex items-start gap-3.5 py-4">
              <div className="flex h-14 w-12 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-xs font-semibold text-neutral-600">
                {item.title.slice(0, 2).toUpperCase()}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-neutral-950">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs text-neutral-500">
                      {item.variantTitle ?? "Standard"}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-medium tabular-nums text-neutral-950">
                    {formatStorePrice(item.subtotal, cart?.currencyCode)}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <div className="inline-flex items-center gap-1 rounded-lg bg-neutral-100 p-0.5">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      onClick={() => void updateQuantity(item.id, item.quantity - 1)}
                      className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-neutral-700 transition hover:bg-white"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-6 text-center text-xs font-semibold tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      onClick={() => void updateQuantity(item.id, item.quantity + 1)}
                      className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-neutral-700 transition hover:bg-white"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>

                  <button
                    type="button"
                    aria-label="Remove item"
                    onClick={() => void updateQuantity(item.id, 0)}
                    className="inline-flex cursor-pointer items-center gap-1 text-xs text-neutral-400 transition hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Drawer>
  );
}
