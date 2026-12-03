export interface CacheStore {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlMs?: number): Promise<void>;
  del(key: string): Promise<void>;
  delByPrefix(prefix: string): Promise<void>;
  clear(): Promise<void>;
}

interface CacheEntry {
  value: unknown;
  expiresAt: number;
}

export class InMemoryCacheStore implements CacheStore {
  private readonly store = new Map<string, CacheEntry>();

  async get<T>(key: string): Promise<T | null> {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return null;
    }
    return entry.value as T;
  }

  async set<T>(key: string, value: T, ttlMs = 30_000): Promise<void> {
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  async del(key: string): Promise<void> {
    this.store.delete(key);
  }

  async delByPrefix(prefix: string): Promise<void> {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
      }
    }
  }

  async clear(): Promise<void> {
    this.store.clear();
  }
}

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

/**
 * Response field projection helper supporting `?fields=id,title,handle`.
 */
export function projectFields<T extends object>(
  items: T[],
  fieldsParam?: string | null,
): Array<Partial<T>> {
  if (!fieldsParam?.trim()) return items;
  const requested = fieldsParam
    .split(",")
    .map((f) => f.trim())
    .filter(Boolean);
  if (requested.length === 0) return items;

  return items.map((item) => {
    const record = item as Record<string, unknown>;
    const projected: Record<string, unknown> = {};
    for (const key of requested) {
      if (key in record) {
        projected[key] = record[key];
      }
    }
    return projected as Partial<T>;
  });
}
