import { readFile } from "node:fs/promises";
import { extname, resolve } from "node:path";
import { serve } from "@hono/node-server";
import { Hono, type MiddlewareHandler } from "hono";
import { cors } from "hono/cors";
import { createZayKernel, type ZayHonoEnv } from "@zay/core";
import { createDbClient, type ZayDbClient } from "@zay/db";
import zayConfig from "../../../zay.config.js";

const MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json",
};

/**
 * Non-production dev role-header fallback when no Better Auth session cookie is present.
 * In production, Better Auth sessions govern all admin & customer authentication.
 */
const devAuthMiddleware: MiddlewareHandler<ZayHonoEnv> = async (c, next) => {
  if (!c.get("principal") && process.env.NODE_ENV !== "production") {
    const roleHeader = c.req.header("x-zay-role");
    if (roleHeader) {
      c.set("principal", {
        id: "usr_dev_operator",
        email: `${roleHeader}@zay.local`,
        roles: [roleHeader],
      });
    }
  }
  await next();
};

async function bootstrap(): Promise<void> {
  const dbUrl = process.env.DATABASE_URL ?? zayConfig.database?.url;
  const useMemory = process.env.ZAY_PERSISTENCE === "memory";
  const port = Number(process.env.PORT ?? zayConfig.server?.port ?? 9000);

  let dbClient: ZayDbClient<Record<string, unknown>> | undefined;
  if (!useMemory && dbUrl) {
    dbClient = createDbClient(dbUrl) as unknown as ZayDbClient<Record<string, unknown>>;
  }

  const kernel = await createZayKernel(zayConfig, {
    dbClient,
    authBaseURL: process.env.BETTER_AUTH_URL ?? `http://localhost:${port}`,
    authMiddleware: devAuthMiddleware,
  });

  const allowedOrigins = zayConfig.server?.corsOrigins ?? [
    "http://localhost:5173",
    "http://localhost:3000",
  ];

  const rootApp = new Hono();
  rootApp.use(
    "*",
    cors({
      origin: allowedOrigins,
      credentials: true,
      allowHeaders: [
        "Content-Type",
        "Authorization",
        "x-zay-role",
        "x-publishable-api-key",
        "Idempotency-Key",
        "X-Request-Id",
      ],
      exposeHeaders: [
        "X-Request-Id",
        "X-Idempotency-Replayed",
        "X-RateLimit-Limit",
        "X-RateLimit-Remaining",
        "Retry-After",
      ],
      allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    }),
  );
  const uploadsRoot = resolve(zayConfig.providerOptions?.localStorageDir ?? "./uploads");
  rootApp.get("/uploads/*", async (c) => {
    const rel = c.req.path.replace(/^\/uploads\/+/, "");
    const abs = resolve(uploadsRoot, rel);
    if (!abs.startsWith(uploadsRoot + "/")) {
      return c.text("Forbidden", 403);
    }
    try {
      const data = await readFile(abs);
      const mime = MIME_BY_EXT[extname(abs).toLowerCase()] ?? "application/octet-stream";
      return new Response(data, { headers: { "Content-Type": mime } });
    } catch {
      return c.text("Not Found", 404);
    }
  });

  rootApp.route("/", kernel.app);

  await kernel.start();

  const server = serve({ fetch: rootApp.fetch, port }, () => {
    console.info(`[zay:server] Listening on http://localhost:${port}`);
    console.info(`[zay:server] Persistence: ${dbClient ? "postgres" : "memory"}`);
    console.info(`[zay:server] Better Auth: ${kernel.auth ? "enabled (/auth/*)" : "disabled"}`);
    console.info(`[zay:server] Loaded plugins: ${kernel.plugins.length}`);
  });

  const shutdown = async () => {
    console.info("[zay:server] Shutting down...");
    server.close();
    await kernel.shutdown();
    await dbClient?.close();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
}

bootstrap().catch((err) => {
  console.error("[zay:server] Fatal boot error:", err);
  process.exit(1);
});
