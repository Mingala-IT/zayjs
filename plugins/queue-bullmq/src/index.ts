import { definePlugin, type ZayPlugin } from "@zay/types";
import type { Redis } from "ioredis";
import { createRedisClient } from "./connection.js";
import { RedisCacheStore } from "./cache-store.js";
import { BullMQCronAdapter } from "./cron-adapter.js";
import { BullMQOutboxQueue } from "./outbox-queue.js";
import { RedisRateLimitStore } from "./rate-limit-store.js";

export * from "./connection.js";
export * from "./outbox-queue.js";
export * from "./cron-adapter.js";
export * from "./rate-limit-store.js";
export * from "./cache-store.js";

export interface QueueBullMQPluginOptions {
  /** Redis connection URL (e.g. `redis://localhost:6379` or `rediss://...`). */
  redisUrl: string;
  /** Optional BullMQ key prefix (default: `"zay"`). */
  prefix?: string;
  /** Max webhook retry attempts (default: `5`). */
  attempts?: number;
  /** Initial exponential backoff delay in ms (default: `2000`). */
  backoffDelayMs?: number;
  /** Webhook worker concurrency (default: `10`). */
  concurrency?: number;
}

/**
 * Official Redis + BullMQ horizontal scale plugin for ZayJS.
 *
 * Swaps core's single-node local adapters for distributed BullMQ queues,
 * repeatable cron schedulers, atomic Redis rate limiting, and Redis caching.
 */
export function queueBullMQPlugin(options: QueueBullMQPluginOptions): ZayPlugin {
  if (!options?.redisUrl?.trim()) {
    throw new Error(
      '[@zay/queue-bullmq] "redisUrl" option is required (e.g. process.env.REDIS_URL).',
    );
  }

  let redis: Redis | null = null;

  return definePlugin({
    name: "@zay/queue-bullmq",
    version: "0.1.0",
    description:
      "Redis + BullMQ horizontal scale plugin for webhooks, cron, rate limits, and cache",
    compatibility: { core: ">=0.1.0 <1.0.0" },
    capabilities: ["queue", "cron", "rate-limit", "cache"],
    setup(ctx) {
      const client = createRedisClient(options.redisUrl);
      redis = client;

      const outboxQueue = new BullMQOutboxQueue({
        redisUrl: options.redisUrl,
        prefix: options.prefix,
        attempts: options.attempts,
        backoffDelayMs: options.backoffDelayMs,
        concurrency: options.concurrency,
      });

      const cronAdapter = new BullMQCronAdapter({
        redisUrl: options.redisUrl,
        prefix: options.prefix,
      });

      const rateLimitStore = new RedisRateLimitStore(client);
      const cacheStore = new RedisCacheStore(client, `${options.prefix ?? "zay"}:`);

      ctx.registerRuntimeAdapters({
        mode: "bullmq",
        outboxQueue,
        cronAdapter,
        rateLimitStore,
        cacheStore,
        healthCheck: async () => {
          await client.ping();
        },
        shutdown: async () => {
          await client.quit().catch(() => {});
        },
      });
    },
    async teardown() {
      if (redis) {
        await redis.quit().catch(() => {});
        redis = null;
      }
    },
  });
}

export default queueBullMQPlugin;
