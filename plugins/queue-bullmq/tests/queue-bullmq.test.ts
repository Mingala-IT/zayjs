import { describe, expect, it, vi } from "vitest";
import {
  BullMQCronAdapter,
  BullMQOutboxQueue,
  CRON_QUEUE_NAME,
  parseRedisConnectionOptions,
  queueBullMQPlugin,
  RedisCacheStore,
  RedisRateLimitStore,
  WEBHOOK_QUEUE_NAME,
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

  it("rejects empty, malformed, unsupported-protocol, and invalid-db Redis URLs", () => {
    expect(() => parseRedisConnectionOptions("")).toThrow(/non-empty Redis URL/i);
    expect(() => parseRedisConnectionOptions("not-a-url")).toThrow(/Invalid Redis URL/i);
    expect(() => parseRedisConnectionOptions("http://localhost:6379")).toThrow(
      /Unsupported Redis protocol/i,
    );
    expect(() => parseRedisConnectionOptions("redis://localhost:6379/not-a-db")).toThrow(
      /Invalid Redis database index/i,
    );
    expect(() => parseRedisConnectionOptions("redis://localhost:6379/-1")).toThrow(
      /Invalid Redis database index/i,
    );
  });

  it("enforces sliding window rate limits with custom prefix isolation", async () => {
    const seenKeys: string[] = [];
    let calls = 0;
    const fakeRedis = {
      async eval(_script: string, _numKeys: number, key: string) {
        seenKeys.push(key);
        calls += 1;
        return [calls, Date.now() + 60_000];
      },
    };

    const defaultStore = new RedisRateLimitStore(fakeRedis);
    const first = await defaultStore.consume("127.0.0.1", 60_000);
    expect(first.count).toBe(1);
    expect(seenKeys[0]).toBe("zay:rl:127.0.0.1");

    const tenantStore = new RedisRateLimitStore(fakeRedis, "store-a:");
    const second = await tenantStore.consume("127.0.0.1", 60_000);
    expect(second.count).toBe(2);
    expect(seenKeys[1]).toBe("store-a:rl:127.0.0.1");
  });

  it("uses cursor-based SCAN for delByPrefix, falls back to keys, and handles malformed JSON", async () => {
    const map = new Map<string, string>([
      ["test:products:1", JSON.stringify({ title: "Mug" })],
      ["test:products:2", JSON.stringify({ title: "Tee" })],
      ["test:orders:1", JSON.stringify({ id: "ord_1" })],
      ["test:broken", "{invalid-json"],
    ]);

    const scanCalls: string[] = [];
    const scanRedis = {
      async get(key: string) {
        return map.get(key) ?? null;
      },
      async set(key: string, value: string) {
        map.set(key, value);
      },
      async del(...keys: string[]) {
        for (const k of keys) map.delete(k);
      },
      async scan(cursor: string, _m: "MATCH", pattern: string) {
        scanCalls.push(`${cursor}:${pattern}`);
        if (cursor === "0") {
          return ["42", ["test:products:1"]] as [string, string[]];
        }
        return ["0", ["test:products:2"]] as [string, string[]];
      },
    };

    const cache = new RedisCacheStore(scanRedis, "test:");
    expect(await cache.get("products:1")).toEqual({ title: "Mug" });
    expect(await cache.get("broken")).toBeNull();

    await cache.delByPrefix("products:");
    expect(scanCalls).toEqual(["0:test:products:*", "42:test:products:*"]);
    expect(await cache.get("products:1")).toBeNull();
    expect(await cache.get("products:2")).toBeNull();
    expect(await cache.get("orders:1")).toEqual({ id: "ord_1" });

    // Fallback when client only implements keys()
    const legacyMap = new Map<string, string>([["ns:a", JSON.stringify(1)]]);
    const legacyCache = new RedisCacheStore(
      {
        async get(key) {
          return legacyMap.get(key) ?? null;
        },
        async set(key, value) {
          legacyMap.set(key, value);
        },
        async del(...keys) {
          for (const k of keys) legacyMap.delete(k);
        },
        async keys(pattern) {
          const prefix = pattern.replace(/\*$/, "");
          return Array.from(legacyMap.keys()).filter((k) => k.startsWith(prefix));
        },
      },
      "ns:",
    );
    await legacyCache.clear();
    expect(legacyMap.size).toBe(0);
  });

  it("throws when redisUrl is missing", () => {
    expect(() => queueBullMQPlugin({ redisUrl: "" })).toThrow(/redisUrl/i);
  });

  it("removes scheduled jobs and closes queue cleanly on BullMQCronAdapter without opening real sockets", async () => {
    const removed: string[] = [];
    const closeQueue = vi.fn().mockResolvedValue(undefined);
    const adapter = Object.assign(Object.create(BullMQCronAdapter.prototype), {
      queueName: CRON_QUEUE_NAME,
      worker: null,
      queue: {
        async removeJobScheduler(id: string) {
          removed.push(id);
        },
        close: closeQueue,
      },
    }) as BullMQCronAdapter;

    await adapter.removeScheduler("restaurant:cleanup");
    expect(removed).toEqual(["cron:restaurant:cleanup"]);

    await adapter.close();
    expect(closeQueue).toHaveBeenCalledTimes(1);
  });

  it("clamps non-finite limits in BullMQOutboxQueue.listFailed and still closes queue when worker close fails", async () => {
    const getFailed = vi.fn().mockResolvedValue([]);
    const closeQueue = vi.fn().mockResolvedValue(undefined);
    const closeWorker = vi.fn().mockRejectedValue(new Error("worker close timeout"));

    const outbox = Object.assign(Object.create(BullMQOutboxQueue.prototype), {
      queueName: WEBHOOK_QUEUE_NAME,
      attempts: 5,
      worker: { close: closeWorker },
      queue: { getFailed, close: closeQueue },
    }) as BullMQOutboxQueue;

    await outbox.listFailed(Number.NaN);
    expect(getFailed).toHaveBeenCalledWith(0, 49);

    await expect(outbox.close()).rejects.toThrow("worker close timeout");
    expect(closeQueue).toHaveBeenCalledTimes(1);
  });
});
