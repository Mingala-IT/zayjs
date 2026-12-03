import type { CacheStore } from "@zay/types";

export type { CacheStore };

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
