import {
  DEFAULTS,
  buildLocalUrl,
  getDefaultCorsOrigins,
  getDefaultTrustedOrigins,
} from "./defaults.js";
import { parseOriginList } from "./origins.js";

export type NodeEnv = "development" | "production" | "test";

export interface EnvConfig {
  nodeEnv: NodeEnv;
  isProduction: boolean;
  isDevelopment: boolean;
  isTest: boolean;
  port: number;
  adminPort: number;
  storefrontPort: number;
  databaseUrl: string;
  redisUrl?: string;
  persistence: "postgres" | "memory";
  storageDir: string;
  authBaseUrl: string;
  authSecret: string;
  corsOrigins: string[];
  trustedOrigins: string[];
  allowLanOrigins: boolean;
}

export interface LoadEnvOptions {}

function parsePort(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 && parsed <= 65535 ? parsed : fallback;
}

function parseBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === "") return fallback;
  const normalized = value.trim().toLowerCase();
  if (normalized === "true" || normalized === "1" || normalized === "yes") return true;
  if (normalized === "false" || normalized === "0" || normalized === "no") return false;
  return fallback;
}

function parseNodeEnv(value: string | undefined): NodeEnv {
  if (value === "production" || value === "test") return value;
  return "development";
}

/**
 * Parses and normalizes server/CLI environment variables with centralized defaults.
 */
export function loadEnv(
  rawEnv: Record<string, string | undefined> = process.env,
  options: LoadEnvOptions = {},
): EnvConfig {
  const nodeEnv = parseNodeEnv(rawEnv.NODE_ENV);
  const isProduction = nodeEnv === "production";
  const isTest = nodeEnv === "test";
  const isDevelopment = !isProduction && !isTest;

  const port = parsePort(rawEnv.PORT, DEFAULTS.serverPort);
  const adminPort = parsePort(rawEnv.ADMIN_PORT, DEFAULTS.adminPort);
  const storefrontPort = parsePort(rawEnv.STOREFRONT_PORT, DEFAULTS.storefrontPort);

  const databaseUrl = rawEnv.DATABASE_URL?.trim() || DEFAULTS.databaseUrl;
  const redisUrl = rawEnv.REDIS_URL?.trim() || undefined;
  const persistence = rawEnv.PERSISTENCE === "memory" ? "memory" : "postgres";
  const storageDir = rawEnv.STORAGE_DIR?.trim() || DEFAULTS.storageDir;

  const authBaseUrl = rawEnv.BETTER_AUTH_URL?.trim() || buildLocalUrl(port);
  const authSecret = rawEnv.BETTER_AUTH_SECRET?.trim() || DEFAULTS.authDevSecret;

  if (
    isProduction &&
    (!rawEnv.BETTER_AUTH_SECRET?.trim() ||
      authSecret === DEFAULTS.authDevSecret ||
      authSecret.length < 16)
  ) {
    throw new Error(
      "[zay:config] BETTER_AUTH_SECRET must be set to a strong secret (>= 16 chars) in production.",
    );
  }

  const extraOrigins = parseOriginList(rawEnv.ZAY_CORS_ORIGINS);
  const corsOrigins =
    extraOrigins.length > 0
      ? extraOrigins
      : getDefaultCorsOrigins({ adminPort, storefrontPort });

  const defaultTrusted = getDefaultTrustedOrigins({
    adminPort,
    storefrontPort,
    serverPort: port,
  });
  const trustedOrigins = Array.from(
    new Set([...corsOrigins, authBaseUrl, ...(extraOrigins.length === 0 ? defaultTrusted : [])]),
  );

  const allowLanOrigins = parseBoolean(rawEnv.ZAY_ALLOW_LAN, !isProduction);

  return {
    nodeEnv,
    isProduction,
    isDevelopment,
    isTest,
    port,
    adminPort,
    storefrontPort,
    databaseUrl,
    redisUrl,
    persistence,
    storageDir,
    authBaseUrl,
    authSecret,
    corsOrigins,
    trustedOrigins,
    allowLanOrigins,
  };
}
