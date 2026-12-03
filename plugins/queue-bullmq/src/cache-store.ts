import type { CacheStore } from "@zay/types";

export interface RedisLikeClient {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, mode: "PX", ttlMs: number): Promise<unknown>;
  del(...keys: string[]): Promise<unknown>;
  keys(pattern: string): Promise<string[]>;
}

/**
 * Distributed Redis CacheStore adapter for multi-instance deployments.
 */
export class RedisCacheStore implements CacheStore {
  constructor(
    private readonly redis: RedisLikeClient,
    private readonly namespace = "zay:",
  ) {}

  async get<T>(key: string): Promise<T | null> {
    const raw = await this.redis.get(`${this.namespace}${key}`);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  async set<T>(key: string, value: T, ttlMs = 30_000): Promise<void> {
    await this.redis.set(
      `${this.namespace}${key}`,
      JSON.stringify(value),
      "PX",
      ttlMs,
    );
  }

  async del(key: string): Promise<void> {
    await this.redis.del(`${this.namespace}${key}`);
  }

  async delByPrefix(prefix: string): Promise<void> {
    const keys = await this.redis.keys(`${this.namespace}${prefix}*`);
    if (keys.length > 0) {
      await this.redis.del(...keys);
    }
  }

  async clear(): Promise<void> {
    await this.delByPrefix("");
  }
}
