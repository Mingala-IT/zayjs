import type { MiddlewareHandler } from "hono";
import type { ZayHonoEnv } from "../../rbac/middleware.js";

export interface RateLimitOptions {
  windowMs?: number;
  maxRequests?: number;
  keyPrefix?: string;
}

interface Bucket {
  count: number;
  resetAt: number;
}

export function createRateLimitMiddleware(
  options: RateLimitOptions = {},
): MiddlewareHandler<ZayHonoEnv> {
  const windowMs = options.windowMs ?? 60_000;
  const maxRequests = options.maxRequests ?? 120;
  const keyPrefix = options.keyPrefix ?? "rl";
  const buckets = new Map<string, Bucket>();
  let calls = 0;

  return async (c, next) => {
    const now = Date.now();
    calls += 1;
    if (calls % 250 === 0) {
      for (const [k, b] of buckets.entries()) {
        if (b.resetAt <= now) buckets.delete(k);
      }
    }

    const forwarded = c.req.header("x-forwarded-for")?.split(",")[0]?.trim();
    const clientIp = forwarded || c.req.header("x-real-ip")?.trim() || "local";
    const key = `${keyPrefix}:${clientIp}`;

    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;
    const remaining = Math.max(0, maxRequests - bucket.count);
    const resetSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));

    c.header("X-RateLimit-Limit", String(maxRequests));
    c.header("X-RateLimit-Remaining", String(remaining));
    c.header("X-RateLimit-Reset", String(Math.ceil(bucket.resetAt / 1000)));

    if (bucket.count > maxRequests) {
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
