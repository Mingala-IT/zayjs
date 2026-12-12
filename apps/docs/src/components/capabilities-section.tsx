import { Blocks, Cpu, Globe, Layers, ShieldCheck, Smartphone } from "lucide-react";

const CAPABILITIES = [
  {
    icon: Layers,
    title: "Modular Commerce",
    description:
      "Independent commerce domains connected through defineLink pivots and RemoteQueryEngine. Access related data across modules over explicit package boundaries without tightly coupling schemas or cross-module foreign keys.",
  },
  {
    icon: Blocks,
    title: "Extensible Modules & Plugins",
    description:
      "Build custom business domains with @zay/module-sdk (defineModule) and @zay/admin-sdk, and wire providers or plugins through zay.config.ts. Extend commerce logic, payment, fulfillment, tax, storage, and notifications without modifying Core.",
  },
  {
    icon: Cpu,
    title: "Durable Saga Workflows",
    description:
      "Orchestrate multi-step commerce operations with persisted execution checkpoints, configurable retries, timeouts, and reverse-order compensation. Support recovery and manual compensation for failed workflows.",
  },
  {
    icon: ShieldCheck,
    title: "Authentication & API Security",
    description:
      "Separate Admin and Customer authentication boundaries with Better Auth, role-based access control, scoped API keys, rate limiting, and Idempotency-Key enforcement for safe request retries.",
  },
  {
    icon: Globe,
    title: "Multi-Currency, Tax & Shipping",
    description:
      "Handle zero-, two-, and three-decimal currencies including MMK, JPY, USD, and KWD. Configure store-wide currencies, regional tax rules, shipping options, stock locations, and destination-based service zones.",
  },
  {
    icon: Smartphone,
    title: "Typed SDK & Live OpenAPI 3.1",
    description:
      "Integrate commerce functionality through the typed @zay/js-sdk (store, admin, and auth namespaces) or inspect the live OpenAPI 3.1 contract served directly at /openapi.json.",
  },
];

export function CapabilitiesSection() {
  return (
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
          <p className="mt-2 text-sm leading-relaxed text-fd-muted-foreground">{description}</p>
        </div>
      ))}
    </div>
  );
}
