# Zay Server (`@zay/server`)

Hono HTTP runtime and worker entrypoint for the ZayJS commerce backend.

## Overview

`@zay/server` boots `@zay/core`'s commerce kernel (`createZayKernel`), connects to PostgreSQL via `@zay/db`, loads plugins from `zay.config.ts`, applies CORS/LAN rules from `@zay/config`, and serves `/store/*`, `/admin/*`, `/auth/*`, `/openapi.json`, `/health`, and local uploaded assets.

## Responsibilities

- Initialize the PostgreSQL database client (`createDbClient`) and `ZayKernel`.
- Configure HTTP CORS and trusted origins using `@zay/config`.
- Serve local disk uploads when using the default `LocalDiskStorageProvider`.
- Start the Node.js HTTP server via `@hono/node-server`.

## Features

- **Store, Admin & Auth APIs**: Mounts all routes provided by `@zay/core` and registered plugins.
- **OpenAPI & Health Probes**: Exposes `/openapi.json`, `/health`, and `/health/ready`.
- **Horizontal Scale Support**: Respects `WORKER_MODE` (`all | web | worker`) when `@zay/queue-bullmq` is enabled.

## Development

```bash
# Run database migrations and seed data first
pnpm db:migrate
pnpm db:seed

# Start dev server (default port 9000)
pnpm --filter @zay/server dev

# Build and run production server
pnpm --filter @zay/server build
pnpm --filter @zay/server start

# Type-check
pnpm --filter @zay/server typecheck
```

### Vercel

The server's `vercel.json` runs `pnpm build:server:vercel` from the workspace root. This builds `@zay/server` and its workspace dependencies in dependency order.

### Environment Variables

- `DATABASE_URL` (required PostgreSQL connection string)
- `AUTH_SECRET` (required in production)
- `AUTH_URL` (default `http://localhost:9000`)
- `PORT` (default `9000`)
- `REDIS_URL` (optional, for `@zay/queue-bullmq`)
- `WORKER_MODE` (`all | web | worker`, default `all`)
- `STORAGE_DIR` (default `./uploads`)
- `CORS_ORIGINS` / `ALLOW_LAN_ORIGINS`

## Related Modules

- [Root README](../../README.md)
- [`@zay/core`](../../packages/core/README.md)
- [`@zay/db`](../../packages/db/README.md)
- [`@zay/config`](../../packages/config/README.md)
