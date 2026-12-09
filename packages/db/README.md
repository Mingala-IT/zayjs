# `@zay/db`

PostgreSQL persistence layer for ZayJS built on Drizzle ORM.

## Overview

`@zay/db` owns all isolated domain database schemas, Drizzle migrations, PostgreSQL repositories, cross-module pivot links (`defineLink`), and `RemoteQueryEngine` graph traversal.

## Public vs. Internal API

- **`@zay/db` (Public API)**: `createDbClient` (with `ZayDbPoolOptions` and safe pool error handling), `generateEntityId`, `defineLink`, `getLinkTableName`, and stable persistence errors (`AmbiguousLinkError`, `DuplicateLinkRegistrationError`, `RemoteQueryLimitError`, `InsufficientInventoryError`).
- **`@zay/db/internal` (Internal API)**: Drizzle `pgTable` schemas, 23 `Postgres*Repository` classes, `PostgresLinkStore`, `DrizzleRemoteQueryAdapter`, `LinkRegistry`, and `RemoteQueryEngine`. Reserved strictly for `@zay/core` and database tests (enforced by `pnpm check:imports`).

## Usage

```ts
import { createDbClient, defineLink } from "@zay/db";

const client = createDbClient(process.env.DATABASE_URL!, undefined, {
  max: 20,
  idleTimeoutMillis: 30_000,
});

const productChannelLink = defineLink(
  { module: "product", entity: "product" },
  { module: "sales_channel", entity: "sales_channel" },
);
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
