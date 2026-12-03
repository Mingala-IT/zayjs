import { createHash } from "node:crypto";
import type { MiddlewareHandler } from "hono";
import type { IdempotencyRepository } from "@zay/db";
import type { ZayHonoEnv } from "../../rbac/middleware.js";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH"]);

/**
 * Medusa/Stripe-style Idempotency-Key middleware for mutating commerce endpoints.
 * Activates only when the `Idempotency-Key` header is supplied.
 */
export function createIdempotencyMiddleware(
  repo: IdempotencyRepository,
): MiddlewareHandler<ZayHonoEnv> {
  return async (c, next) => {
    if (!MUTATING_METHODS.has(c.req.method)) {
      await next();
      return;
    }

    const rawKey = c.req.header("idempotency-key")?.trim();
    if (!rawKey) {
      await next();
      return;
    }

    if (rawKey.length > 255) {
      return c.json(
        {
          error: "INVALID_IDEMPOTENCY_KEY",
          message: "Idempotency-Key header must be 255 characters or fewer",
          requestId: c.get("requestId"),
        },
        400,
      );
    }

    let bodyText = "";
    try {
      bodyText = await c.req.raw.clone().text();
    } catch {
      bodyText = "";
    }

    const requestHash = createHash("sha256")
      .update(`${c.req.method}:${c.req.path}:${bodyText}`)
      .digest("hex");

    const acquired = await repo.acquire({
      key: rawKey,
      method: c.req.method,
      path: c.req.path,
      requestHash,
    });

    if (acquired.state === "mismatch") {
      return c.json(
        {
          error: "IDEMPOTENCY_KEY_MISMATCH",
          message: "Idempotency-Key was already used with a different request payload",
          requestId: c.get("requestId"),
        },
        409,
      );
    }

    if (acquired.state === "in_progress") {
      return c.json(
        {
          error: "IDEMPOTENCY_IN_PROGRESS",
          message: "A request with this Idempotency-Key is currently being processed",
          requestId: c.get("requestId"),
        },
        409,
      );
    }

    if (acquired.state === "replay") {
      c.header("X-Idempotency-Replayed", "true");
      const status = (acquired.record.responseStatus ?? 200) as Parameters<
        typeof c.json
      >[1];
      return c.json(acquired.record.responseBody ?? {}, status);
    }

    try {
      await next();
      const status = c.res.status;
      if (status >= 500) {
        await repo.release(rawKey);
        return;
      }

      let responseBody: unknown = null;
      const contentType = c.res.headers.get("content-type") ?? "";
      if (contentType.includes("application/json")) {
        responseBody = await c.res.clone().json().catch(() => null);
      }
      await repo.complete(rawKey, status, responseBody);
    } catch (err) {
      await repo.release(rawKey);
      throw err;
    }
  };
}
