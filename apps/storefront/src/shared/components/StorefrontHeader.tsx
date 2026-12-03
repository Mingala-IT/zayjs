"use client";

import { Menu, ShoppingBag, User, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/features/cart/hooks/useCart";

export function StorefrontHeader({ storeName }: { storeName: string }) {
  const { itemCount, openDrawer } = useCart();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200/70 bg-white/85 backdrop-blur-md">
      <div className="mx-auto grid h-14 max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 sm:h-16 sm:px-6">
        <div className="flex items-center">
          <button
            type="button"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-neutral-700 transition hover:bg-neutral-100 hover:text-neutral-950 sm:hidden"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>

          <nav className="hidden items-center gap-6 text-sm font-medium text-neutral-600 sm:flex">
            <Link href="/#catalog" className="transition hover:text-neutral-950">
              Shop
            </Link>
            <Link href="/checkout" className="transition hover:text-neutral-950">
              Checkout
            </Link>
          </nav>
        </div>

        <div className="flex min-w-0 justify-center">
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="truncate text-xs font-semibold uppercase tracking-[0.16em] text-neutral-950 transition hover:opacity-75 sm:text-sm sm:tracking-[0.2em]"
          >
            {storeName}
          </Link>
        </div>

        <div className="flex items-center justify-end gap-2 sm:gap-3">
          <Link
            href="/account"
            aria-label="Account"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-950 sm:hidden"
          >
            <User className="h-4 w-4" />
          </Link>
          <Link
            href="/account"
            className="hidden text-xs font-medium text-neutral-600 transition hover:text-neutral-950 sm:inline-block"
          >
            Account
          </Link>
          <button
            type="button"
            onClick={openDrawer}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-neutral-100 px-2.5 py-1.5 text-xs font-medium text-neutral-900 transition hover:bg-neutral-200/80 sm:gap-2 sm:px-3.5"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Bag</span>
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-neutral-950 px-1.5 text-[11px] font-semibold text-white">
              {itemCount}
            </span>
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-neutral-200/70 bg-white px-4 py-3 sm:hidden"
        >
          <div className="flex flex-col space-y-1 text-sm font-medium text-neutral-700">
            <Link
              href="/#catalog"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-xl px-3 py-2 transition hover:bg-neutral-100 hover:text-neutral-950"
            >
              Shop
            </Link>
            <Link
              href="/account"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-xl px-3 py-2 transition hover:bg-neutral-100 hover:text-neutral-950"
            >
              Account &amp; Orders
            </Link>
            <Link
              href="/checkout"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-xl px-3 py-2 transition hover:bg-neutral-100 hover:text-neutral-950"
            >
              Checkout
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
