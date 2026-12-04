# `@zay/queue-bullmq`

Redis and BullMQ horizontal scale plugin for ZayJS.

## Overview

`@zay/queue-bullmq` swaps `@zay/core`'s single-node zero-Redis adapters (`LocalOutboxQueue`, `LocalCronAdapter`, `InMemoryRateLimitStore`, `InMemoryCacheStore`) for distributed Redis-backed implementations powered by BullMQ and `ioredis`.

## Features

- **Webhook Outbox & DLQ**: `BullMQOutboxQueue` (`zay-webhooks`) with configurable retry attempts, exponential backoff, and concurrency.
- **Distributed Cron**: `BullMQCronAdapter` (`zay-cron`) using BullMQ repeatable job schedulers.
- **Rate Limiting & Cache**: Atomic Redis Lua sliding-window `RedisRateLimitStore` and `RedisCacheStore`.

## Usage

Register the plugin in `zay.config.ts` when `REDIS_URL` is configured:

```ts
import { queueBullMQPlugin } from "@zay/queue-bullmq";

export default {
  plugins: [
    ...(process.env.REDIS_URL
      ? [queueBullMQPlugin({ redisUrl: process.env.REDIS_URL })]
      : []),
  ],
};
```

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
