<p align="center">
  <img src=".github/cover.png" alt="ZayJS Commerce Framework" width="100%" />
</p>

# ZayJS Commerce Framework

Modular, headless TypeScript commerce framework built with isolated domain modules, decoupled link pivots, Saga workflows, role-based access control, and unified Base UI apps.

## System Overview

```mermaid
flowchart LR
  STORE["<b>Storefront</b><br/>Next.js 15 App"]:::entry
  ADMIN["<b>Admin Console</b><br/>Vite + React 19"]:::entry
  API["<b>Zay Server</b><br/>Hono Edge HTTP"]:::ioc
  CORE["<b>Core Modules</b><br/>Saga Workflows & RBAC"]:::app
  DATA["<b>Data Layer</b><br/>Drizzle + Link Pivots"]:::data
  PG[("<b>PostgreSQL 18</b><br/>74 Isolated Tables")]:::db
  OUTBOX["<b>Event Outbox</b><br/>Signed Webhooks"]:::async

  STORE -->|"Store API"| API
  ADMIN -->|"Admin API"| API
  API -->|"Routes & Auth"| CORE
  CORE -->|"Repositories"| DATA
  DATA -->|"SQL & Pivots"| PG
  CORE -.->|"Domain Events"| OUTBOX

  classDef entry fill:#e0f2fe,stroke:#0284c7,stroke-width:1.5px,color:#0369a1,rx:6px,ry:6px;
  classDef ioc fill:#fef3c7,stroke:#d97706,stroke-width:1.5px,color:#92400e,rx:6px,ry:6px;
  classDef app fill:#ede9fe,stroke:#7c3aed,stroke-width:1.5px,color:#5b21b6,rx:6px,ry:6px;
  classDef data fill:#f1f5f9,stroke:#475569,stroke-width:1.5px,color:#1e293b,rx:6px,ry:6px;
  classDef db fill:#ffe4e6,stroke:#e11d48,stroke-width:1.5px,color:#9f1239,rx:6px,ry:6px;
  classDef async fill:#ecfdf5,stroke:#059669,stroke-width:1.5px,color:#065f46,rx:6px,ry:6px;
```

## Workspace Packages

| Package | Role | Key Stack |
|---|---|---|
| `@zay/config` | Centralized env loader, defaults, LAN & CORS helpers | TypeScript, Node ESM |
| `@zay/utils` | Isomorphic currency, order, date, and error utilities | TypeScript, Intl |
| `@zay/types` | Shared DTOs, interfaces, and Zod validation schemas | TypeScript, Zod |
| `@zay/db` | Drizzle ORM schemas, decoupled links, repositories | Drizzle ORM, PostgreSQL |
| `@zay/core` | Commerce kernel, Saga workflows, RBAC, webhooks | Hono, Better Auth, Vitest |
| `@zay/ui` | Shared accessible UI primitives | Base UI, Tailwind CSS v4 |
| `@zay/admin-sdk` | Admin plugin slots, RBAC gates, extension hooks | React 19, TypeScript |
| `create-zay-plugin` | CLI scaffolding for external commerce plugins | Node.js ESM |
| `@zay/server` | HTTP server runtime and static upload serving | Hono Node Server |
| `@zay/admin` | Merchant operations dashboard | Vite, React Router, TanStack Query |
| `@zay/storefront` | Customer-facing online store | Next.js 15 App Router |

## Core Capabilities

- **Modular Commerce**: Isolated modules for Regions, Sales Channels, Products (Types, Tags, Multi-Image Gallery, CSV), Pricing, Stock Locations, Inventory Reservations, Customers, Promotions, Campaigns, Carts, Payments, Fulfillments, Taxes, Shipping Zones, Orders, Draft Orders, and Order Edits.
- **Zero Cross-Module Foreign Keys**: All cross-domain relationships route through 9 decoupled `defineLink` pivot tables and a batched `RemoteQueryEngine`.
- **Saga Workflows**: Transactional multi-step workflows (`createProducts`, `completeCart`, `createFulfillment`, `refundPayment`) with automatic LIFO compensations and persistent execution logging.
- **Production Edge Security**: Request ID tracing, security headers, sliding-window rate limiting, `Idempotency-Key` replay protection, Publishable/Secret API key auth, persistent RBAC, and HMAC-SHA256 signed outbound webhooks via a durable event outbox.
- **OpenAPI 3.1 Contract**: Live schema served at `GET /openapi.json` alongside `/health` and `/health/ready`.

## Getting Started

### Prerequisites

- Node.js 22+
- pnpm 8+
- PostgreSQL 16+ (optional; falls back cleanly to in-memory mode with `PERSISTENCE=memory`)

### Installation

```bash
# 1. Install workspace dependencies
pnpm install

# 2. Configure environment variables
cp .env.example .env

# 3. Run database migrations and seed demo catalog
pnpm db:migrate
pnpm db:seed

# 4. Build all packages and apps
pnpm build
```

### Development Servers

```bash
# Start API Server (:9000), Admin (:5173), and Storefront (:3000)
pnpm --filter @zay/server dev
pnpm --filter @zay/admin dev
pnpm --filter @zay/storefront dev
```

### Verification Commands

```bash
pnpm build      # Build all 11 workspace packages and apps
pnpm typecheck  # Strict TypeScript check across all 11 projects
pnpm test       # Run Vitest suite (@zay/config + @zay/utils + @zay/core + @zay/admin-sdk)
```
