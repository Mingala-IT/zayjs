import { STOREFRONT_DEFAULTS } from "@zay/config/client";
import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { StorefrontProviders } from "@/shared/components/Providers";
import { StorefrontFooter } from "@/shared/components/StorefrontFooter";
import { StorefrontHeader } from "@/shared/components/StorefrontHeader";
import { resolveStoreContext } from "@/shared/lib/region";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: STOREFRONT_DEFAULTS.storefrontTitle,
  description: "Minimalist online storefront",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const ctx = await resolveStoreContext();

  return (
    <html lang="en" className={plusJakarta.variable}>
      <body
        suppressHydrationWarning
        className="flex min-h-screen flex-col bg-white text-neutral-950 antialiased selection:bg-neutral-900 selection:text-white"
      >
        <StorefrontProviders>
          <StorefrontHeader storeName={ctx.storeName} />
          <div className="flex-1">{children}</div>
          <StorefrontFooter
            storeName={ctx.storeName}
            regions={ctx.regions}
            activeRegionId={ctx.activeRegion?.id ?? null}
          />
        </StorefrontProviders>
      </body>
    </html>
  );
}
