import { HomeLayout } from "fumadocs-ui/layouts/home";
import {
  ArrowRight,
  Blocks,
  Code2,
  Cpu,
  Globe,
  Layers,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import Link from "next/link";
import { baseOptions } from "@/app/layout.config";
import { HeroPreview } from "@/components/hero-preview";
import { HeroShowcase } from "@/components/hero-showcase";

const STATS = [
  { value: "TypeScript", label: "End-to-end type safety" },
  { value: "Modular", label: "Isolated database schemas" },
  { value: "Lightweight", label: "Minimal dependencies, maximum flexibility" },
  { value: "MIT Licensed", label: "Open source, zero vendor lock-in" },
];

const CAPABILITIES = [
  {
    icon: Layers,
    title: "Modular Commerce",
    description:
      "Isolated domain modules linked with defineLink pivots and RemoteQueryEngine—zero tangled joins.",
  },
  {
    icon: Blocks,
    title: "Zero-Touch Plugins",
    description:
      "Add payments, storage, search, or Admin screens in zay.config.ts without editing core.",
  },
  {
    icon: Cpu,
    title: "Saga Workflows",
    description:
      "Multi-step checkouts, refunds, and fulfillments roll back automatically in reverse order on failure.",
  },
  {
    icon: ShieldCheck,
    title: "Edge Security & Auth",
    description:
      "Isolated Admin and Customer auth, RBAC, rate limits, Idempotency-Key, and signed webhooks.",
  },
  {
    icon: Globe,
    title: "Multi-Currency & Tax",
    description:
      "Handles 0-, 2-, and 3-decimal currencies (MMK, JPY, USD, KWD), tax rules, and shipping zones.",
  },
  {
    icon: Smartphone,
    title: "SDK & OpenAPI 3.1",
    description:
      "Typed @zay/js-sdk for web and mobile plus a live OpenAPI 3.1 schema at /openapi.json.",
  },
];

const MODULE_PILLARS = [
  {
    title: "Catalog & Pricing",
    items: [
      "Products & Variants",
      "Types & Tags",
      "Multi-Image & CSV",
      "Collections",
      "Price Lists",
      "Promotions & Campaigns",
    ],
  },
  {
    title: "Inventory & Shipping",
    items: [
      "Stock Locations",
      "Reservations",
      "Shipping Zones",
      "Fulfillment Sets",
    ],
  },
  {
    title: "Checkout & Orders",
    items: [
      "Carts",
      "Payments",
      "Tax Regions",
      "Orders",
      "Draft Orders",
      "Order Edits",
    ],
  },
  {
    title: "Platform & Security",
    items: [
      "Regions",
      "Sales Channels",
      "API Keys & RBAC",
      "Durable Outbox",
      "OpenAPI 3.1",
    ],
  },
];

export default function HomePage() {
  return (
    <HomeLayout {...baseOptions}>
      <main className="flex flex-1 flex-col overflow-x-hidden">
        {/* Hero with subtle dot-grid backdrop & Admin + Mobile showcase */}
        <section className="zay-hero-grid border-b border-fd-border px-4 pt-12 pb-14 sm:px-6 sm:pt-20 sm:pb-20">
          <div className="mx-auto flex max-w-6xl flex-col items-center text-center">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-fd-border bg-fd-card px-3.5 py-1.5 text-xs font-medium text-fd-muted-foreground shadow-xs">
              <Code2 className="h-3.5 w-3.5 text-fd-foreground" />
              <span>Open-Source TypeScript Commerce</span>
            </div>

            <h1 className="max-w-3xl text-3xl font-bold tracking-tight text-fd-foreground sm:text-5xl lg:text-6xl">
              Build commerce without framework lock-in.
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-relaxed text-fd-muted-foreground sm:text-lg">
              Headless commerce API, Admin Console, Next.js Storefront, plugin system, and
              typed SDK for web and mobile.
            </p>

            {/* Stacked full-width buttons on mobile, inline row on desktop */}
            <div className="mt-7 flex w-full max-w-sm flex-col items-stretch justify-center gap-2.5 sm:max-w-none sm:flex-row sm:items-center sm:gap-3">
              <Link
                href="/docs/getting-started/installation"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-fd-primary px-5 py-2.5 text-sm font-medium text-fd-primary-foreground transition hover:opacity-90"
              >
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/docs/why-zayjs"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-fd-border bg-fd-card px-5 py-2.5 text-sm font-medium text-fd-foreground transition hover:bg-fd-accent"
              >
                Why ZayJS
              </Link>
              <Link
                href="/docs/plugins"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-fd-border bg-fd-card px-5 py-2.5 text-sm font-medium text-fd-foreground transition hover:bg-fd-accent"
              >
                Explore Plugins
              </Link>
            </div>

            <HeroShowcase />
          </div>
        </section>

        {/* Architecture stats bar */}
        <section className="border-b border-fd-border bg-fd-card/50 px-6 py-8">
          <div className="mx-auto grid max-w-5xl grid-cols-2 gap-6 text-center sm:grid-cols-4">
            {STATS.map((item) => (
              <div key={item.label}>
                <div className="text-2xl font-semibold tracking-tight text-fd-foreground sm:text-3xl">
                  {item.value}
                </div>
                <div className="mt-1 text-xs text-fd-muted-foreground">{item.label}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Interactive Code Preview */}
        <section className="mx-auto w-full max-w-5xl px-4 pt-16 sm:px-6">
          <div className="text-center">
            <h2 className="text-2xl font-semibold tracking-tight text-fd-foreground sm:text-3xl">
              Configure, query, and extend in TypeScript.
            </h2>
            <p className="mx-auto mt-2.5 max-w-lg text-sm text-fd-muted-foreground">
              Clean declarative config, isomorphic SDK calls, and event-driven plugins.
            </p>
          </div>
          <HeroPreview />
        </section>

        {/* Capabilities Grid */}
        <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="rounded-2xl border border-fd-border bg-fd-card p-6 transition hover:border-fd-foreground/25"
              >
                <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-fd-muted text-fd-foreground">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="text-base font-semibold text-fd-foreground">{title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-fd-muted-foreground">
                  {description}
                </p>
              </div>
            ))}
          </div>

          {/* Commerce Modules Breakdown */}
          <div className="mt-16 rounded-2xl border border-fd-border bg-fd-card p-6 sm:p-8">
            <div className="mb-6 text-center sm:text-left">
              <h2 className="text-xl font-semibold tracking-tight text-fd-foreground sm:text-2xl">
                Everything Commerce Needs, Cleanly Grouped
              </h2>
              <p className="mt-1.5 text-sm text-fd-muted-foreground">
                Isolated core modules connected via decoupled links and durable workflows.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {MODULE_PILLARS.map((pillar) => (
                <div
                  key={pillar.title}
                  className="rounded-xl border border-fd-border bg-fd-background p-4"
                >
                  <h3 className="text-xs font-semibold tracking-wide text-fd-foreground uppercase">
                    {pillar.title}
                  </h3>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {pillar.items.map((item) => (
                      <span
                        key={item}
                        className="rounded-md bg-fd-muted px-2 py-0.5 text-[11px] font-medium text-fd-muted-foreground"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom CTA */}
          <div className="mt-16 rounded-2xl border border-fd-border bg-fd-card p-8 text-center sm:p-12">
            <h2 className="text-2xl font-semibold tracking-tight text-fd-foreground">
              Own your commerce stack.
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-sm text-fd-muted-foreground">
              Start on one server. Split into web and BullMQ worker replicas when traffic
              grows.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/docs/getting-started/first-store"
                className="inline-flex items-center gap-2 rounded-lg bg-fd-primary px-5 py-2.5 text-sm font-medium text-fd-primary-foreground transition hover:opacity-90"
              >
                Launch Your First Store
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/docs/reference/api-reference"
                className="inline-flex items-center gap-2 rounded-lg border border-fd-border bg-fd-background px-5 py-2.5 text-sm font-medium text-fd-foreground transition hover:bg-fd-accent"
              >
                API Reference
              </Link>
            </div>
          </div>
        </section>
      </main>
    </HomeLayout>
  );
}
