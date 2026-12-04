# `@zay/core`

Core headless commerce engine, Saga workflows, Hono routers, Better Auth, and RBAC for ZayJS.

## Overview

`@zay/core` coordinates all commerce domain services, multi-step Saga workflows (`WorkflowEngine`), HTTP API routes (`/store/*`, `/admin/*`, `/auth/*`), durable domain events, provider registries, and plugin loading.

## Responsibilities

- Boot the commerce kernel (`createZayKernel`) and dependency container.
- Execute multi-step mutations via `WorkflowEngine` (`completeCart`, `createProducts`, `createFulfillment`, `shipFulfillment`, `refundPayment`, `createOrderExchange`, `createOrderClaim`) with LIFO compensation and checkpoints.
- Enforce Better Auth session isolation (`/auth/admin/*` vs `/auth/store/*`) and `requirePermission(...)` RBAC guards.
- Provide zero-Redis single-node defaults (`LocalOutboxQueue`, `LocalCronAdapter`, `InMemoryRateLimitStore`, `InMemoryCacheStore`) overridable by plugins.

## Usage

```ts
import { createZayKernel } from "@zay/core";
import { createDbClient } from "@zay/db";

const dbClient = createDbClient(process.env.DATABASE_URL!);
const kernel = await createZayKernel(config, { dbClient });
```

## Development

```bash
pnpm --filter @zay/core build
pnpm --filter @zay/core typecheck
pnpm --filter @zay/core test
pnpm --filter @zay/core test:unit
pnpm --filter @zay/core test:integration
pnpm --filter @zay/core test:workflow
```

## Architecture Notes

- Domain services never import another domain's Drizzle tables directly; cross-domain reads use `LinkRegistry` and `RemoteQueryEngine`.
- Vendor SDKs are excluded from `@zay/core` and implemented as standalone plugins.

## Related Modules

- [Root README](../../README.md)
- [`@zay/db`](../db/README.md)
- [`@zay/types`](../types/README.md)
- [`@zay/server`](../../apps/server/README.md)
