import { HomeLayout } from "fumadocs-ui/layouts/home";
import {
  ArrowRight,
  Blocks,
  Cpu,
  Globe,
  Layers,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import Link from "next/link";
import { ZayLogo } from "@zay/ui";
import { baseOptions } from "@/app/layout.config";
import { HeroPreview } from "@/components/hero-preview";

const STATS = [
  { value: "TypeScript", label: "End-to-end typed" },
  { value: "Modular", label: "Isolated DB schemas" },
  { value: "Zero Redis", label: "Single-node ready" },
  { value: "MIT", label: "Zero vendor lock-in" },
];

const CAPABILITIES = [
  {
    icon: Layers,
    title: "Modular by Design",
    description:
      "Database schemas split cleanly by domain. Connect modules with defineLink—no tangled joins.",
  },
  {
    icon: Blocks,
    title: "Zero-Touch Plugins",
    description:
      "Add payments, storage, search, or Admin screens in zay.config.ts without editing core.",
  },
  {
    icon: Cpu,
    title: "Scale on Demand",
    description:
      "Start with PostgreSQL only. Add @zay/queue-bullmq when you scale to multiple replicas.",
  },
  {
    icon: ShieldCheck,
    title: "Separate Auth & Roles",
    description:
      "Isolated Admin and Customer logins, role permissions, staff invites, and mobile tokens.",
  },
  {
    icon: Globe,
    title: "Global Currencies",
    description:
      "Handles 0-, 2-, and 3-decimal currencies (MMK, JPY, USD, KWD), tax rules, and shipping.",
  },
  {
    icon: Smartphone,
    title: "Web & Mobile SDK",
    description:
      "One typed SDK (@zay/js-sdk) for Next.js, React Native, and backend scripts.",
  },
];

export default function HomePage() {
  return (
    <HomeLayout {...baseOptions}>
      <main className="flex flex-1 flex-col">
        {/* Hero with subtle dot-grid backdrop */}
        <section className="zay-hero-grid border-b border-fd-border px-6 py-16 sm:py-24">
          <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-fd-border bg-fd-card px-3.5 py-1.5 text-xs font-medium text-fd-muted-foreground shadow-xs">
              <ZayLogo size={16} />
              <span>Open-Source TypeScript Commerce</span>
            </div>

            <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-fd-foreground sm:text-6xl">
              Build commerce without framework lock-in.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-fd-muted-foreground sm:text-lg">
              Headless commerce API, Admin Console, Next.js Storefront, plugin system, and
              typed SDK for web and mobile.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/docs/getting-started/installation"
                className="inline-flex items-center gap-2 rounded-lg bg-fd-primary px-5 py-2.5 text-sm font-medium text-fd-primary-foreground transition hover:opacity-90"
              >
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/docs/why-zayjs"
                className="inline-flex items-center gap-2 rounded-lg border border-fd-border bg-fd-card px-5 py-2.5 text-sm font-medium text-fd-foreground transition hover:bg-fd-accent"
              >
                Why ZayJS
              </Link>
              <Link
                href="/docs/plugins"
                className="inline-flex items-center gap-2 rounded-lg border border-fd-border bg-fd-card px-5 py-2.5 text-sm font-medium text-fd-foreground transition hover:bg-fd-accent"
              >
                Explore Plugins
              </Link>
            </div>

            <HeroPreview />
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

        {/* Capabilities Grid */}
        <section className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-20">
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
