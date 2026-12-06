import {
  Blocks,
  Cpu,
  Globe,
  Layers,
  ShieldCheck,
  Smartphone,
} from "lucide-react";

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
          <p className="mt-2 text-sm leading-relaxed text-fd-muted-foreground">
            {description}
          </p>
        </div>
      ))}
    </div>
  );
}
