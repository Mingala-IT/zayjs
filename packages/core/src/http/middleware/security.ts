import type { MiddlewareHandler } from "hono";
import type { ZayHonoEnv } from "../../rbac/middleware.js";

export const securityHeadersMiddleware: MiddlewareHandler<ZayHonoEnv> = async (
  c,
  next,
) => {
  await next();
  c.header("X-Content-Type-Options", "nosniff");
  c.header("X-Frame-Options", "DENY");
  c.header("Referrer-Policy", "no-referrer");
  c.header("X-XSS-Protection", "0");
};

export function bodyLimitMiddleware(
  maxBytes = 2 * 1024 * 1024,
): MiddlewareHandler<ZayHonoEnv> {
  return async (c, next) => {
    const contentLength = c.req.header("content-length");
    if (contentLength) {
      const bytes = Number(contentLength);
      if (Number.isFinite(bytes) && bytes > maxBytes) {
        return c.json(
          {
            error: "PAYLOAD_TOO_LARGE",
            message: `Request body exceeds maximum size of ${maxBytes} bytes`,
            requestId: c.get("requestId"),
          },
          413,
        );
      }
    }
    await next();
  };
}
