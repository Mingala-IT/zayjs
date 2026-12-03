import { readFile } from "node:fs/promises";
import { networkInterfaces } from "node:os";
import { extname, resolve } from "node:path";
import { serve } from "@hono/node-server";
import { buildOriginUrl, loadEnv, resolveCorsOrigin } from "@zay/config";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { createZayKernel } from "@zay/core";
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

function getLanIpv4Addresses(): string[] {
  const nets = networkInterfaces();
  const addresses: string[] = [];
  for (const group of Object.values(nets)) {
    for (const iface of group ?? []) {
      if (iface.family === "IPv4" && !iface.internal) {
        addresses.push(iface.address);
      }
    }
  }
  return addresses;
}

async function bootstrap(): Promise<void> {
  const env = loadEnv();
  const dbUrl = zayConfig.database?.url ?? env.databaseUrl;
  const useMemory = env.persistence === "memory";
  const port = zayConfig.server?.port ?? env.port;
  const authBaseUrl = env.authBaseUrl;

  let dbClient: ZayDbClient<Record<string, unknown>> | undefined;
  if (!useMemory && dbUrl) {
    dbClient = createDbClient(dbUrl) as unknown as ZayDbClient<Record<string, unknown>>;
  }

  const kernel = await createZayKernel(zayConfig, {
    dbClient,
    authBaseUrl,
    redisUrl: env.redisUrl,
    workerMode: env.workerMode,
  });

  const allowedOrigins = zayConfig.server?.corsOrigins ?? env.corsOrigins;

  const rootApp = new Hono();
  rootApp.use(
    "*",
    cors({
      origin: (origin) => resolveCorsOrigin(origin, allowedOrigins, env.allowLanOrigins),
      credentials: true,
      allowHeaders: [
        "Content-Type",
        "Authorization",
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
        "set-auth-token",
      ],
      allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    }),
  );
  const uploadsRoot = resolve(zayConfig.providerOptions?.localStorageDir ?? env.storageDir);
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

  // Verify Redis connectivity upfront (Redis + BullMQ are mandatory for @zay/server)
  await kernel.pingRedis();
  await kernel.start();

  const server = serve({ fetch: rootApp.fetch, port }, () => {
    console.info(`[zay:server] Listening on ${buildOriginUrl(port)}`);
    if (env.allowLanOrigins) {
      for (const ip of getLanIpv4Addresses()) {
        console.info(`[zay:server] LAN access:   ${buildOriginUrl(port, ip)}`);
      }
    }
    console.info(`[zay:server] Persistence: ${dbClient ? "postgres" : "memory"}`);
    console.info(
      `[zay:server] Queue/Scale: Redis + BullMQ (role=${kernel.workerMode})`,
    );
    console.info(
      `[zay:server] Auth:        ${kernel.adminAuth ? "enabled (/auth/*)" : "disabled"}`,
    );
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
