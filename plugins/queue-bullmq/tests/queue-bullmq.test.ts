import { describe, expect, it } from "vitest";
import {
  parseRedisConnectionOptions,
  queueBullMQPlugin,
  RedisCacheStore,
  RedisRateLimitStore,
} from "../src/index.js";

describe("@zay/queue-bullmq", () => {
  it("parses Redis URLs with BullMQ-safe options", () => {
    const opts = parseRedisConnectionOptions("redis://user:p%40ss@redis-main:6380/2");
    expect(opts.host).toBe("redis-main");
    expect(opts.port).toBe(6380);
    expect(opts.username).toBe("user");
    expect(opts.password).toBe("p@ss");
    expect(opts.db).toBe(2);
    expect(opts.maxRetriesPerRequest).toBeNull();
    expect(opts.tls).toBeUndefined();

    const tlsOpts = parseRedisConnectionOptions("rediss://cache.example.com:6380");
    expect(tlsOpts.tls).toEqual({});
  });

  it("enforces sliding window rate limits via RedisRateLimitStore", async () => {
    let calls = 0;
    const fakeRedis = {
      async eval() {
        calls += 1;
        return [calls, Date.now() + 60_000];
      },
    };
    const store = new RedisRateLimitStore(fakeRedis);
    const first = await store.consume("rl:127.0.0.1", 60_000);
    const second = await store.consume("rl:127.0.0.1", 60_000);
    expect(first.count).toBe(1);
    expect(second.count).toBe(2);
  });

  it("stores and invalidates keys in RedisCacheStore", async () => {
    const map = new Map<string, string>();
    const fakeRedis = {
      async get(key: string) {
        return map.get(key) ?? null;
      },
      async set(key: string, value: string) {
        map.set(key, value);
      },
      async del(...keys: string[]) {
        for (const k of keys) map.delete(k);
      },
      async keys(pattern: string) {
        const prefix = pattern.replace(/\*$/, "");
        return Array.from(map.keys()).filter((k) => k.startsWith(prefix));
      },
    };

    const cache = new RedisCacheStore(fakeRedis, "test:");
    await cache.set("products:1", { title: "Mug" }, 5_000);
    expect(await cache.get("products:1")).toEqual({ title: "Mug" });
    await cache.delByPrefix("products:");
    expect(await cache.get("products:1")).toBeNull();
  });

  it("throws when redisUrl is missing", () => {
    expect(() => queueBullMQPlugin({ redisUrl: "" })).toThrow(/redisUrl/i);
  });

  it("removes scheduled jobs from underlying BullMQ queue on removeScheduler()", async () => {
    const { BullMQCronAdapter } = await import("../src/cron-adapter.js");
    const adapter = new BullMQCronAdapter({ redisUrl: "redis://127.0.0.1:6379" });
    const removed: string[] = [];
    (
      adapter as unknown as {
        queue: { removeJobScheduler: (id: string) => Promise<void>; close: () => Promise<void> };
      }
    ).queue = {
      async removeJobScheduler(id: string) {
        removed.push(id);
      },
      async close() {},
    };

    await adapter.removeScheduler("restaurant:cleanup");
    expect(removed).toEqual(["cron:restaurant:cleanup"]);
    await adapter.close();
  });
});
