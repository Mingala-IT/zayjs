# `@zay/queue-bullmq`

Redis and BullMQ horizontal scale plugin for ZayJS.

## Overview

`@zay/queue-bullmq` swaps `@zay/core`'s single-node zero-Redis adapters (`LocalOutboxQueue`, `LocalCronAdapter`, `InMemoryRateLimitStore`, `InMemoryCacheStore`) for distributed Redis-backed implementations powered by BullMQ and `ioredis`.

## Features

- **Webhook Outbox & DLQ**: `BullMQOutboxQueue` (`zay-webhooks`) with configurable retry attempts, exponential backoff, deduplication, and concurrency.
- **Distributed Cron**: `BullMQCronAdapter` (`zay-cron`) using BullMQ repeatable job schedulers.
- **Rate Limiting & Cache**: Prefix-scoped atomic Redis Lua sliding-window `RedisRateLimitStore` and cursor-based `SCAN` `RedisCacheStore`.
- **Lifecycle Safety**: Health check (`client.ping()`) and idempotent shutdown/teardown closing Redis, outbox, and cron resources cleanly.

## Usage

Register the plugin in `zay.config.ts` when `REDIS_URL` is configured:

```ts
import { queueBullMQPlugin } from "@zay/queue-bullmq";
import { defineConfig } from "@zay/types";

export default defineConfig({
  plugins: [
    ...(process.env.REDIS_URL
      ? [
          queueBullMQPlugin({
            redisUrl: process.env.REDIS_URL,
            prefix: "zay",
            attempts: 5,
            backoffDelayMs: 2_000,
            concurrency: 10,
            cronConcurrency: 5,
          }),
        ]
      : []),
  ],
});
```

### Options

| Option            | Type     | Default      | Description                                                 |
| ----------------- | -------- | ------------ | ----------------------------------------------------------- |
| `redisUrl`        | `string` | _(required)_ | `redis://` or `rediss://` connection URL                    |
| `prefix`          | `string` | `"zay"`      | Shared key prefix for BullMQ queues, rate limits, and cache |
| `attempts`        | `number` | `5`          | Maximum webhook delivery attempts                           |
| `backoffDelayMs`  | `number` | `2000`       | Initial exponential backoff delay in milliseconds           |
| `concurrency`     | `number` | `10`         | Webhook worker concurrency                                  |
| `cronConcurrency` | `number` | `5`          | Cron worker concurrency                                     |

## Development

```bash
pnpm --filter @zay/queue-bullmq build
pnpm --filter @zay/queue-bullmq typecheck
pnpm --filter @zay/queue-bullmq test
```

## Related Modules

- [Root README](../../README.md)
- [`@zay/core`](../../packages/core/README.md)
- [`@zay/server`](../../apps/server/README.md)
