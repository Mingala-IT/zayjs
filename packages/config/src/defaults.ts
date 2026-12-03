import { PORTS } from "./client.js";

export { PORTS };

/**
 * Single source of truth for default runtime ports, hosts, URLs, and dev fallbacks.
 */
export const DEFAULTS = {
  host: "localhost",
  serverPort: PORTS.server,
  adminPort: PORTS.admin,
  storefrontPort: PORTS.storefront,
  databaseUrl: "postgres://postgres:password@localhost:5432/zay_dev",
  redisUrl: "redis://localhost:6379",
  storageDir: "./uploads",
  authDevSecret: "zay-dev-secret-change-in-production-32chars!",
} as const;

export function buildLocalUrl(port: number, protocol: "http" | "https" = "http"): string {
  return `${protocol}://${DEFAULTS.host}:${port}`;
}

export function getDefaultCorsOrigins(ports?: {
  adminPort?: number;
  storefrontPort?: number;
}): string[] {
  return [
    buildLocalUrl(ports?.adminPort ?? PORTS.admin),
    buildLocalUrl(ports?.storefrontPort ?? PORTS.storefront),
  ];
}

export function getDefaultTrustedOrigins(ports?: {
  adminPort?: number;
  storefrontPort?: number;
  serverPort?: number;
}): string[] {
  return [
    ...getDefaultCorsOrigins(ports),
    buildLocalUrl(ports?.serverPort ?? PORTS.server),
  ];
}
