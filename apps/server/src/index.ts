import { networkInterfaces } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { buildOriginUrl, loadEnv, resolveCorsOrigin } from "@zay/config";
import { createZayKernel } from "@zay/core";
import { createDbClient, type ZayDbClient } from "@zay/db";
import { Hono } from "hono";
import { cors } from "hono/cors";
import zayConfig from "../../../zay.config.js";
import { createLocalUploadsRouter } from "./uploads.js";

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
  const port = zayConfig.server?.port ?? env.port;
  const authBaseUrl = env.authBaseUrl;

  if (!dbUrl) {
    throw new Error(
      "[zay:server] DATABASE_URL (or zayConfig.database.url) is required for PostgreSQL persistence.",
    );
  }

  const dbClient = createDbClient(dbUrl) as unknown as ZayDbClient<Record<string, unknown>>;

  const workspaceRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

  const kernel = await createZayKernel(zayConfig, {
    dbClient,
    authBaseUrl,
    workerMode: env.workerMode,
    moduleBaseDir: workspaceRoot,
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
  rootApp.route(
    "/uploads",
    createLocalUploadsRouter(zayConfig.providerOptions?.localStorageDir ?? env.storageDir),
  );
  rootApp.route("/", kernel.app);

  // Run runtime health checks registered by active plugins (e.g. Redis ping for @zay/queue-bullmq)
  await kernel.healthCheck();
  await kernel.start();

  const server = serve({ fetch: rootApp.fetch, port }, () => {
    console.info(`[zay:server] Listening on ${buildOriginUrl(port)}`);
    if (env.allowLanOrigins) {
      for (const ip of getLanIpv4Addresses()) {
        console.info(`[zay:server] LAN access:   ${buildOriginUrl(port, ip)}`);
      }
    }
    console.info("[zay:server] Persistence: postgres");
    console.info(`[zay:server] Queue/Scale: ${kernel.queueMode} (role=${kernel.workerMode})`);
    console.info("[zay:server] Auth:        enabled (/auth/*)");
    console.info(`[zay:server] Loaded plugins: ${kernel.plugins.length}`);
    console.info(`[zay:server] Loaded modules: ${kernel.customModules.length}`);
  });

  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;

    console.info("[zay:server] Shutting down...");
    let exitCode = 0;
    try {
      server.close();
      await kernel.shutdown();
      await dbClient.close();
    } catch (err) {
      exitCode = 1;
      console.error("[zay:server] Error during shutdown:", err);
    } finally {
      process.exit(exitCode);
    }
  };

  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
}

bootstrap().catch((err) => {
  console.error("[zay:server] Fatal boot error:", err);
  process.exit(1);
});
