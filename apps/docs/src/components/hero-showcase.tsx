import {
  Blocks,
  Box,
  Code2,
  LayoutDashboard,
  Menu,
  Package,
  Percent,
  Puzzle,
  Search,
  Settings,
  Shield,
  ShoppingBag,
  Tag,
  User,
  Users,
} from "lucide-react";
import { ZayLogo } from "@zay/ui";

const FLOATING_FEATURES = [
  {
    icon: Code2,
    title: "Headless API",
    subtitle: "Hono + OpenAPI 3.1",
    badgeClass: "bg-blue-500 text-white",
  },
  {
    icon: Puzzle,
    title: "Plugin System",
    subtitle: "Zero-touch extensions",
    badgeClass: "bg-emerald-500 text-white",
  },
  {
    icon: Blocks,
    title: "TypeScript SDK",
    subtitle: "Web & React Native",
    badgeClass: "bg-violet-500 text-white",
  },
];

const KPIS = [
  { label: "Orders", value: "5", sub: "Recent USD: $35.70" },
  { label: "Products", value: "4", sub: "1 sales channel(s)" },
  { label: "Regions", value: "2", sub: "Multi-currency & tax" },
  { label: "Module Links", value: "9", sub: "1 external plugin(s)" },
];

const RECENT_ORDERS = [
  {
    id: "#0006",
    customer: "Thura Aung",
    date: "Dec 3, 2026, 06:31 PM",
    payment: "captured",
    paymentClass: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
    paymentDot: "bg-emerald-500",
    fulfillment: "fulfilled",
    fulfillmentClass: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
    fulfillmentDot: "bg-emerald-500",
    amount: "565,500 MMK",
  },
  {
    id: "#0005",
    customer: "Hnin Wai",
    date: "Dec 3, 2026, 04:15 PM",
    payment: "captured",
    paymentClass: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
    paymentDot: "bg-emerald-500",
    fulfillment: "fulfilled",
    fulfillmentClass: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
    fulfillmentDot: "bg-emerald-500",
    amount: "68,000 MMK",
  },
  {
    id: "#0004",
    customer: "Kyaw Min",
    date: "Dec 3, 2026, 01:40 PM",
    payment: "authorized",
    paymentClass: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
    paymentDot: "bg-amber-500",
    fulfillment: "pending",
    fulfillmentClass: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
    fulfillmentDot: "bg-sky-500",
    amount: "135,500 MMK",
  },
  {
    id: "#0003",
    customer: "May Thu",
    date: "Dec 3, 2026, 11:20 AM",
    payment: "captured",
    paymentClass: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
    paymentDot: "bg-emerald-500",
    fulfillment: "fulfilled",
    fulfillmentClass: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
    fulfillmentDot: "bg-emerald-500",
    amount: "$35.70",
  },
  {
    id: "#0002",
    customer: "Aung Ko",
    date: "Dec 3, 2026, 09:05 AM",
    payment: "captured",
    paymentClass: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
    paymentDot: "bg-emerald-500",
    fulfillment: "fulfilled",
    fulfillmentClass: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
    fulfillmentDot: "bg-emerald-500",
    amount: "45,500 MMK",
  },
];

const STORE_PRODUCTS = [
  { initials: "EC", title: "Essential Cotton Tee", price: "45,000 MMK" },
  { initials: "CS", title: "Canvas Studio Tote", price: "68,000 MMK" },
  { initials: "LC", title: "Linen Chore Coat", price: "125,000 MMK" },
  { initials: "SM", title: "Studio Ceramic Mug", price: "28,000 MMK" },
];

export function HeroShowcase() {
  return (
    <div className="relative mx-auto mt-12 w-full max-w-6xl px-1 pb-6 sm:mt-14 sm:px-4 sm:pb-10">
      {/* Subtle pastel ambient glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-8 left-1/4 h-56 w-56 rounded-full bg-indigo-500/10 blur-3xl dark:bg-indigo-400/10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-4 right-1/4 h-56 w-56 rounded-full bg-emerald-500/10 blur-3xl dark:bg-emerald-400/10"
      />

      <div className="relative flex flex-col items-center justify-center gap-6 lg:flex-row lg:items-center lg:gap-6">
        {/* Left floating feature cards (desktop) */}
        <div className="hidden shrink-0 flex-col gap-3.5 xl:flex">
          {FLOATING_FEATURES.map(({ icon: Icon, title, subtitle, badgeClass }) => (
            <div
              key={title}
              className="flex items-center gap-3 rounded-2xl border border-fd-border bg-fd-background/95 px-4 py-3 text-left shadow-sm backdrop-blur"
            >
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${badgeClass}`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-fd-foreground">{title}</div>
                <div className="text-[11px] text-fd-muted-foreground">{subtitle}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Center Zay Commerce Admin + Overlapping Storefront Phone */}
        <div className="relative w-full max-w-[740px] pr-3 pb-8 sm:pr-12 sm:pb-10">
          {/* Zay Commerce Admin Window */}
          <div className="overflow-hidden rounded-2xl border border-fd-border bg-white text-left shadow-2xl dark:bg-neutral-950">
            <div className="flex">
              {/* Left Sidebar (matches Zay Commerce screenshot) */}
              <aside className="hidden w-40 shrink-0 flex-col justify-between border-r border-fd-border bg-white p-3 sm:flex dark:bg-neutral-950">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 px-1.5 pt-0.5">
                    <ZayLogo size={18} />
                    <span className="truncate text-[11px] font-semibold text-fd-foreground">
                      Zay Commerce
                    </span>
                  </div>

                  <nav className="space-y-0.5 text-[10px]">
                    <div className="flex items-center gap-2 rounded-lg bg-slate-950 px-2.5 py-1.5 font-medium text-white dark:bg-white dark:text-slate-950">
                      <LayoutDashboard className="h-3 w-3 shrink-0" />
                      <span>Dashboard</span>
                    </div>
                    {[
                      { icon: ShoppingBag, label: "Orders" },
                      { icon: Package, label: "Products" },
                      { icon: Box, label: "Inventory" },
                      { icon: Users, label: "Customers" },
                      { icon: Tag, label: "Promotions" },
                      { icon: Percent, label: "Price Lists" },
                    ].map(({ icon: Icon, label }) => (
                      <div
                        key={label}
                        className="flex items-center gap-2 px-2.5 py-1 text-fd-muted-foreground"
                      >
                        <Icon className="h-3 w-3 shrink-0" />
                        <span>{label}</span>
                      </div>
                    ))}
                  </nav>
                </div>

                <div className="space-y-2 pt-5">
                  <div className="flex items-center gap-2 px-2.5 text-[10px] text-fd-muted-foreground">
                    <Settings className="h-3 w-3 shrink-0" />
                    <span>Settings</span>
                  </div>
                  <div className="rounded-xl border border-fd-border bg-neutral-50/70 p-2 dark:bg-neutral-900/50">
                    <div className="text-[10px] font-semibold text-fd-foreground">Admin</div>
                    <div className="truncate text-[9px] text-fd-muted-foreground">
                      admin@zayjs.dev
                    </div>
                    <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-indigo-500/10 px-1.5 py-0.5 text-[8px] font-medium text-indigo-600 dark:text-indigo-300">
                      <Shield className="h-2 w-2" />
                      <span>Super Admin</span>
                    </div>
                  </div>
                </div>
              </aside>

              {/* Right Content Pane */}
              <div className="min-w-0 flex-1 bg-slate-50/50 dark:bg-neutral-900/20">
                {/* Top Header Bar */}
                <div className="flex items-center justify-between border-b border-fd-border bg-white px-3.5 py-2 sm:px-5 dark:bg-neutral-950">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center sm:hidden">
                      <ZayLogo size={15} />
                    </span>
                    <span className="text-[11px] font-medium text-fd-muted-foreground">
                      Home
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 rounded-lg border border-fd-border bg-neutral-50 px-2 py-0.5 text-[10px] text-fd-muted-foreground dark:bg-neutral-900">
                    <Search className="h-2.5 w-2.5" />
                    <span>Quick Jump</span>
                    <span className="rounded bg-white px-1 font-mono text-[8px] shadow-2xs dark:bg-neutral-800">
                      ⌘K
                    </span>
                  </div>
                </div>

                <div className="p-3.5 sm:p-5">
                  <div>
                    <div className="text-sm font-semibold text-fd-foreground sm:text-base">
                      Dashboard
                    </div>
                    <div className="text-[10px] text-fd-muted-foreground sm:text-[11px]">
                      Store overview and recent activity.
                    </div>
                  </div>

                  {/* 4 KPI Cards */}
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {KPIS.map((kpi) => (
                      <div
                        key={kpi.label}
                        className="rounded-xl border border-fd-border bg-white p-2.5 dark:bg-neutral-950"
                      >
                        <div className="text-[9px] text-fd-muted-foreground">
                          {kpi.label}
                        </div>
                        <div className="mt-0.5 text-base font-bold tracking-tight text-fd-foreground">
                          {kpi.value}
                        </div>
                        <div className="truncate text-[8px] text-fd-muted-foreground">
                          {kpi.sub}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Recent Orders (5 Myanmar Customer Orders) */}
                  <div className="mt-3 rounded-xl border border-fd-border bg-white p-3 dark:bg-neutral-950">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-fd-foreground">
                        Recent Orders
                      </span>
                      <span className="text-[9px] font-medium text-indigo-600 dark:text-indigo-400">
                        View all →
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {RECENT_ORDERS.map((order) => (
                        <div
                          key={order.id}
                          className="flex items-center justify-between gap-2 border-t border-fd-border/70 pt-1.5 first:border-t-0 first:pt-0"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-[10px] font-medium text-fd-foreground">
                              {order.id} · {order.customer}
                            </div>
                            <div className="text-[8px] text-fd-muted-foreground">
                              {order.date}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            <span
                              className={`hidden items-center gap-1 rounded-full px-1.5 py-0.5 text-[8px] font-medium md:inline-flex ${order.paymentClass}`}
                            >
                              <span
                                className={`h-1 w-1 rounded-full ${order.paymentDot}`}
                              />
                              {order.payment}
                            </span>
                            <span
                              className={`hidden items-center gap-1 rounded-full px-1.5 py-0.5 text-[8px] font-medium sm:inline-flex ${order.fulfillmentClass}`}
                            >
                              <span
                                className={`h-1 w-1 rounded-full ${order.fulfillmentDot}`}
                              />
                              {order.fulfillment}
                            </span>
                            <span className="whitespace-nowrap font-mono text-[9px] font-semibold text-fd-foreground sm:pl-1">
                              {order.amount}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Overlapping Mobile Storefront Phone (matches Storefront screenshot with 4 square cards) */}
          <div className="absolute right-0 bottom-0 w-[178px] overflow-hidden rounded-[22px] border-[3px] border-neutral-900 bg-white text-left shadow-2xl sm:w-[234px] sm:rounded-[28px] dark:border-neutral-700 dark:bg-neutral-950">
            {/* Top Mobile Nav */}
            <div className="flex items-center justify-between border-b border-fd-border px-2.5 py-2 sm:px-3">
              <Menu className="h-3 w-3 text-fd-muted-foreground" />
              <span className="text-[8px] font-semibold tracking-[0.2em] text-fd-foreground sm:text-[9px]">
                ZAY STORE
              </span>
              <div className="flex items-center gap-1.5">
                <User className="h-2.5 w-2.5 text-fd-muted-foreground" />
                <span className="inline-flex items-center gap-1 rounded-full border border-fd-border px-1.5 py-0.5 text-[7px] font-semibold text-fd-foreground">
                  <ShoppingBag className="h-2 w-2" />
                  <span>1</span>
                </span>
              </div>
            </div>

            <div className="p-2.5 sm:p-3">
              {/* Heading */}
              <div className="text-[11px] font-semibold tracking-tight text-fd-foreground sm:text-xs">
                Latest arrivals
              </div>
              <div className="text-[8px] text-fd-muted-foreground">
                4 products available
              </div>

              {/* Search Input */}
              <div className="mt-1.5 flex items-center gap-1 rounded-full border border-fd-border px-2 py-1 text-[8px] text-fd-muted-foreground">
                <Search className="h-2 w-2 shrink-0" />
                <span className="truncate">Search products...</span>
              </div>

              {/* Collection Filter Pills */}
              <div className="mt-1.5 flex items-center gap-1">
                <span className="rounded-full bg-neutral-950 px-2 py-0.5 text-[7px] font-medium text-white dark:bg-white dark:text-neutral-950">
                  All
                </span>
                <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[7px] font-medium text-neutral-600 dark:bg-neutral-900 dark:text-neutral-400">
                  Essentials
                </span>
              </div>

              {/* 2x2 Grid of 4 Square Product Cards */}
              <div className="mt-2 grid grid-cols-2 gap-1.5 sm:gap-2">
                {STORE_PRODUCTS.map((product) => (
                  <div key={product.initials} className="min-w-0">
                    <div className="relative flex aspect-square w-full items-center justify-center rounded-lg bg-stone-100 sm:rounded-xl dark:bg-neutral-900">
                      <span className="flex h-6 w-6 items-center justify-center rounded-md bg-white text-[8px] font-semibold text-neutral-700 shadow-2xs sm:h-8 sm:w-8 sm:rounded-lg sm:text-[9px] dark:bg-neutral-800 dark:text-neutral-200">
                        {product.initials}
                      </span>
                      <span className="absolute right-1 bottom-1 rounded-full bg-neutral-950 px-1.5 py-0.5 text-[6px] font-medium whitespace-nowrap text-white sm:right-1.5 sm:bottom-1.5 sm:text-[6.5px] dark:bg-white dark:text-neutral-950">
                        + Quick add
                      </span>
                    </div>
                    <div className="mt-1 truncate text-[7.5px] font-medium text-fd-foreground sm:text-[8px]">
                      {product.title}
                    </div>
                    <div className="text-[7px] font-semibold text-fd-foreground sm:text-[7.5px]">
                      {product.price}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right floating Tech Stack badge (desktop) */}
        <div className="hidden w-40 shrink-0 flex-col items-center rounded-2xl border border-fd-border bg-fd-background/95 p-4 text-center shadow-sm backdrop-blur xl:flex">
          <div className="flex items-center justify-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-950 font-mono text-[11px] font-bold text-white dark:bg-white dark:text-neutral-950">
              TS
            </span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/15 font-mono text-[11px] font-bold text-sky-600 dark:text-sky-400">
              RN
            </span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-amber-400/20 font-mono text-[11px] font-bold text-amber-700 dark:text-amber-300">
              N
            </span>
          </div>
          <p className="mt-2.5 text-[11px] leading-snug text-fd-muted-foreground">
            Works with your favorite TypeScript stack
          </p>
        </div>
      </div>
    </div>
  );
}
