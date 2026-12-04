# `@zay/config`

Centralized environment configuration, default ports, CORS, and origin resolution for ZayJS.

## Overview

`@zay/config` loads and normalizes runtime environment variables (`loadEnv`), defines default server/admin/storefront ports (`PORTS`), and resolves CORS and Better Auth trusted origins across localhost and private LAN networks in development.

## Responsibilities

- Parse server environment variables (`NODE_ENV`, `PORT`, `DATABASE_URL`, `REDIS_URL`, `WORKER_MODE`, `AUTH_URL`, `AUTH_SECRET`, `CORS_ORIGINS`, `ALLOW_LAN_ORIGINS`).
- Resolve client API URLs for browser, LAN, and SSR contexts via `@zay/config/client`.
- Enforce production origin lockdown (private LAN origins are only auto-allowed outside production).

## Usage

```ts
import { loadEnv, resolveCorsOrigin } from "@zay/config";
import { resolveClientApiUrl } from "@zay/config/client";

const env = loadEnv();
const apiUrl = resolveClientApiUrl({ explicitUrl: process.env.NEXT_PUBLIC_ZAY_SERVER_URL });
```

## Development

```bash
pnpm --filter @zay/config build
pnpm --filter @zay/config typecheck
pnpm --filter @zay/config test
```

## Related Modules

- [Root README](../../README.md)
- [`@zay/server`](../../apps/server/README.md)
- [`@zay/core`](../core/README.md)
