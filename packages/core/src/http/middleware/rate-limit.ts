import { randomUUID } from "node:crypto";
import type { MiddlewareHandler } from "hono";
import type { ZayHonoEnv } from "../../rbac/middleware.js";

export interface RateLimitConsumeResult {
  count: number;
  resetAt: number;
}

export interface RateLimitStore {
  consume(
    key: string,
    windowMs: number,
    maxRequests: number,
  ): Promise<RateLimitConsumeResult> | RateLimitConsumeResult;
}

export interface RedisEvalLike {
  eval(
    script: string,
    numKeys: number,
    ...args: Array<string | number>
  ): Promise<unknown>;
}

export interface RateLimitOptions {
  windowMs?: number;
  maxRequests?: number;
  keyPrefix?: string;
  /** Distributed rate-limit store (`RedisRateLimitStore` in runtime, or mock in tests). */
  store: RateLimitStore;
}

/**
 * Atomic Redis sorted-set sliding window Lua script.
 * Guarantees accurate shared rate limiting across N horizontal server replicas.
 */
const SLIDING_WINDOW_LUA = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local window_ms = tonumber(ARGV[2])
local member = ARGV[3]
local window_start = now - window_ms

redis.call("ZREMRANGEBYSCORE", key, 0, window_start)
redis.call("ZADD", key, now, member)
local count = redis.call("ZCARD", key)
local oldest = redis.call("ZRANGE", key, 0, 0, "WITHSCORES")
redis.call("PEXPIRE", key, window_ms)

local reset_at = now + window_ms
if oldest[2] then
  reset_at = tonumber(oldest[2]) + window_ms
end
return { count, reset_at }
`;

export class RedisRateLimitStore implements RateLimitStore {
  constructor(private readonly redis: RedisEvalLike) {}

  async consume(
    key: string,
    windowMs: number,
  ): Promise<RateLimitConsumeResult> {
    const now = Date.now();
    const member = `${now}:${randomUUID()}`;
    const result = (await this.redis.eval(
      SLIDING_WINDOW_LUA,
      1,
      `zay:rl:${key}`,
      now,
      windowMs,
      member,
    )) as [number | string, number | string];

    return {
      count: Number(result[0] ?? 1),
      resetAt: Number(result[1] ?? now + windowMs),
    };
  }
}

export function createRateLimitMiddleware(
  options: RateLimitOptions,
): MiddlewareHandler<ZayHonoEnv> {
  const windowMs = options.windowMs ?? 60_000;
  const maxRequests = options.maxRequests ?? 120;
  const keyPrefix = options.keyPrefix ?? "rl";
  const { store } = options;

  return async (c, next) => {
    const now = Date.now();
    const forwarded = c.req.header("x-forwarded-for")?.split(",")[0]?.trim();
    const clientIp = forwarded || c.req.header("x-real-ip")?.trim() || "local";
    const key = `${keyPrefix}:${clientIp}`;

    let result: RateLimitConsumeResult;
    try {
      result = await store.consume(key, windowMs, maxRequests);
    } catch (err) {
      // Fail-open on transient Redis errors so commerce traffic is never blocked
      console.warn(
        "[zay:rate-limit] Redis store error (failing open):",
        err instanceof Error ? err.message : String(err),
      );
      await next();
      return;
    }

    const remaining = Math.max(0, maxRequests - result.count);
    const resetSeconds = Math.max(1, Math.ceil((result.resetAt - now) / 1000));

    c.header("X-RateLimit-Limit", String(maxRequests));
    c.header("X-RateLimit-Remaining", String(remaining));
    c.header("X-RateLimit-Reset", String(Math.ceil(result.resetAt / 1000)));

    if (result.count > maxRequests) {
      c.header("Retry-After", String(resetSeconds));
      return c.json(
        {
          error: "RATE_LIMIT_EXCEEDED",
          message: "Too many requests, please retry later",
          retryAfterSeconds: resetSeconds,
          requestId: c.get("requestId"),
        },
        429,
      );
    }

    await next();
  };
}
