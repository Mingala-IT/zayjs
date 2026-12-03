"use client";

import { ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useCart } from "@/features/cart/hooks/useCart";

export function StorefrontHeader({ storeName }: { storeName: string }) {
  const { itemCount, openDrawer } = useCart();

  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200/70 bg-white/85 backdrop-blur-md">
      <div className="mx-auto grid h-16 max-w-6xl grid-cols-3 items-center px-6">
        <nav className="flex items-center gap-6 text-sm font-medium text-neutral-600">
          <Link href="/#catalog" className="transition hover:text-neutral-950">
            Shop
          </Link>
          <Link
            href="/checkout"
            className="hidden transition hover:text-neutral-950 sm:inline-block"
          >
            Checkout
          </Link>
        </nav>

        <div className="flex justify-center">
          <Link
            href="/"
            className="text-sm font-semibold uppercase tracking-[0.2em] text-neutral-950 transition hover:opacity-75"
          >
            {storeName}
          </Link>
        </div>

        <div className="flex items-center justify-end gap-3">
          <Link
            href="/account"
            className="hidden text-xs font-medium text-neutral-600 transition hover:text-neutral-950 sm:inline-block"
          >
            Account
          </Link>
          <button
            type="button"
            onClick={openDrawer}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-neutral-100 px-3.5 py-1.5 text-xs font-medium text-neutral-900 transition hover:bg-neutral-200/80"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>Bag</span>
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-neutral-950 px-1.5 text-[11px] font-semibold text-white">
              {itemCount}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
