import type { CronQueueAdapter } from "../cron/bullmq-scheduler.js";
import type {
  OutboxQueueAdapter,
  QueueStatsDTO,
} from "../events/bullmq-outbox-worker.js";
import type { RateLimitStore } from "../http/middleware/rate-limit.js";

export function isTestRuntime(): boolean {
  return process.env.NODE_ENV === "test" || Boolean(process.env.VITEST);
}

/**
 * Lightweight no-op adapters used ONLY during automated Vitest unit tests
 * when a live Redis server is not attached. Never used in development or production.
 */
export function createTestOnlyQueueAdapter(): OutboxQueueAdapter {
  return {
    async enqueue() {},
    startWorker() {},
    async getStats(): Promise<QueueStatsDTO> {
      return {
        mode: "bullmq",
        queueName: "zay-webhooks",
        waiting: 0,
        active: 0,
        completed: 0,
        failed: 0,
        delayed: 0,
      };
    },
    async listFailed() {
      return [];
    },
    async retryFailed() {
      return false;
    },
    async removeFailed() {
      return false;
    },
    async close() {},
  };
}

export function createTestOnlyCronAdapter(): CronQueueAdapter {
  return {
    async upsertScheduler() {},
    async enqueueNow() {},
    startWorker() {},
    async getStats(): Promise<QueueStatsDTO> {
      return {
        mode: "bullmq",
        queueName: "zay-cron",
        waiting: 0,
        active: 0,
        completed: 0,
        failed: 0,
        delayed: 0,
      };
    },
    async close() {},
  };
}

export function createTestOnlyRateLimitStore(): RateLimitStore {
  const counts = new Map<string, { count: number; resetAt: number }>();
  return {
    consume(key, windowMs) {
      const now = Date.now();
      let bucket = counts.get(key);
      if (!bucket || bucket.resetAt <= now) {
        bucket = { count: 0, resetAt: now + windowMs };
        counts.set(key, bucket);
      }
      bucket.count += 1;
      return { count: bucket.count, resetAt: bucket.resetAt };
    },
  };
}
