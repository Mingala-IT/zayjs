# `@zay/core`

Core headless commerce engine, Saga workflows, Hono routers, Better Auth, module/plugin loaders, and RBAC for ZayJS.

## Overview

`@zay/core` coordinates ZayJS's commerce domain services, durable `WorkflowEngine` Sagas, Hono HTTP routers (`/store/*`, `/admin/*`, `/auth/*`, `/openapi.json`), durable outbox events, provider registries, and runtime plugin/module lifecycles.

## Public API vs. Internal Boundary

- **`@zay/core`**: Public entry exposing `createZayKernel`, `KernelLifecycleError`, `ModuleDatabaseIsolationError`, `DuplicateProviderRegistrationError`, built-in default providers, `respond`, `requirePermission`, `verifyWebhookSignature`, `createStep` / `createWorkflow` / `stepResponse`, and public types (`ZayKernel`, `ZayKernelOptions`, `ZayLogger`).
- **`@zay/core/internal`**: Internal entry reserved for framework infrastructure (`ModuleLoader`, `PluginLoader`, `applyModuleMigrations`, `prepareModuleMigrationPlan`, `ProviderRegistry`, `RbacService`, domain services, and router factories). Enforced statically by `pnpm check:imports`.

## Responsibilities

- Boot the commerce kernel (`createZayKernel`) with fail-safe startup cleanup and idempotent shutdown.
- Resolve, dependency-sort, validate, and isolate custom modules (`ModuleLoader`, `ModuleServiceRegistry`, `mod_<slug>_*` table prefix enforcement) and plugins (`PluginLoader`) with transactional rollback on setup errors.
- Apply explicit, checksum-verified module SQL migrations (`applyModuleMigrations`) under a PostgreSQL advisory lock—never run automatically during normal HTTP startup.
- Execute multi-step mutations via `WorkflowEngine` (`completeCart`, `createProducts`, `createFulfillment`, `shipFulfillment`, `refundPayment`, `createOrderExchange`, `createOrderClaim`) with LIFO compensation and persisted checkpoints.
- Enforce Better Auth session isolation (`/auth/admin/*` vs. `/auth/store/*`) and `requirePermission(...)` RBAC guards.
- Provide zero-Redis single-node defaults (`LocalOutboxQueue`, `LocalCronAdapter`, `InMemoryRateLimitStore`, `InMemoryCacheStore`) overridable by plugins.

## Usage

```ts
import { createZayKernel } from "@zay/core";
import { createDbClient } from "@zay/db";

const dbClient = createDbClient(process.env.DATABASE_URL!);
const kernel = await createZayKernel(config, {
  dbClient,
  moduleBaseDir: process.cwd(),
});
await kernel.start();
```

## Development & Testing

```bash
pnpm --filter @zay/core build
pnpm --filter @zay/core typecheck
pnpm --filter @zay/core test
pnpm --filter @zay/core test:unit
pnpm --filter @zay/core test:integration
pnpm --filter @zay/core test:workflow
```

## Related Packages

- [`@zay/types`](../types/README.md)
- [`@zay/db`](../db/README.md)
- [`@zay/module-sdk`](../module-sdk/README.md)
- [`@zay/server`](../../apps/server/README.md)
