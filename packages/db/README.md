# `@zay/db`

PostgreSQL persistence layer for ZayJS built on Drizzle ORM.

## Overview

`@zay/db` owns all isolated domain database schemas, Drizzle migrations, PostgreSQL repositories, cross-module pivot links (`defineLink`), and `RemoteQueryEngine` graph traversal.

## Responsibilities

- Define domain tables under `src/schemas/` and migrations under `drizzle/`.
- Implement repository classes (`Postgres*Repository`) with transaction and row-locking support.
- Coordinate cross-module relationships via `defineLink(...)`, `LinkRegistry`, `PostgresLinkStore`, and `RemoteQueryEngine`.

## Features

- **Isolated Domain Schemas**: Separate schema files for catalog, pricing, inventory, cart, order, payment, fulfillment, tax, promotion, customer, RBAC, auth, and platform outbox/workflows.
- **RemoteQuery v2**: Nested graph queries, filter operators (`$in`, `$gt`, `$contains`), field projection, and pagination (`graphWithCount`).
- **PGlite Integration Tests**: Verified against real Drizzle migrations using embedded PGlite (`@electric-sql/pglite`).

## Usage

```ts
import { createDbClient, PostgresOrderRepository } from "@zay/db";

const client = createDbClient(process.env.DATABASE_URL!);
const orders = new PostgresOrderRepository(client.db);
```

## Development

```bash
pnpm --filter @zay/db build
pnpm --filter @zay/db typecheck
pnpm --filter @zay/db test
pnpm --filter @zay/db test:integration

# Drizzle schema & migrations
pnpm --filter @zay/db db:generate
pnpm --filter @zay/db db:migrate
pnpm --filter @zay/db db:seed
```

## Related Modules

- [Root README](../../README.md)
- [`@zay/core`](../core/README.md)
- [`@zay/types`](../types/README.md)
