import { Redis, type RedisOptions } from "ioredis";

export interface ZayRedisOptions {
  /** Redis connection URL (e.g. `redis://localhost:6379` or `rediss://...`). */
  url: string;
  /** Optional key prefix namespace (default: `"zay:"`). */
  keyPrefix?: string;
}

/**
 * Parses a Redis URL into BullMQ-compatible `ioredis` connection options.
 * Sets `maxRetriesPerRequest: null` as required by BullMQ workers.
 */
export function parseRedisConnectionOptions(redisUrl: string): RedisOptions {
  const parsed = new URL(redisUrl);
  const dbPath = parsed.pathname.replace(/^\//, "");
  const db = dbPath ? Number(dbPath) : 0;

  return {
    host: parsed.hostname || "127.0.0.1",
    port: parsed.port ? Number(parsed.port) : 6379,
    username: parsed.username ? decodeURIComponent(parsed.username) : undefined,
    password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
    db: Number.isInteger(db) && db >= 0 ? db : 0,
    ...(parsed.protocol === "rediss:" ? { tls: {} } : {}),
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  };
}

/**
 * Creates a managed `ioredis` client for shared rate limiting and health checks.
 * Note: BullMQ creates its own dedicated blocking connections using `parseRedisConnectionOptions`.
 */
export function createRedisClient(redisUrl: string): Redis {
  const client = new Redis(parseRedisConnectionOptions(redisUrl));
  client.on("error", (err) => {
    console.error("[zay:redis] Connection error:", err.message);
  });
  return client;
}
