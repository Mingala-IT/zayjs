/**
 * Browser-safe runtime URL helpers (zero Node.js imports, zero secret access).
 * Safe to import from Vite (Admin) and Next.js Client/Server Components (Storefront).
 */
export const PORTS = {
  server: 9000,
  admin: 5173,
  storefront: 3000,
} as const;

interface BrowserLocationLike {
  protocol?: string;
  hostname?: string;
}

interface GlobalWithWindow {
  window?: {
    location?: BrowserLocationLike;
  };
}

/**
 * Resolves the ZayJS server base URL for frontend apps:
 * 1. Explicit env override (`VITE_ZAY_SERVER_URL` / `NEXT_PUBLIC_ZAY_SERVER_URL`) when set.
 * 2. In a browser without an override: derives `<protocol>//<window.location.hostname>:<port>`
 *    so both `localhost` and same-Wi-Fi LAN IPs work automatically with zero config.
 * 3. In SSR / Node without an override: falls back to `http://localhost:<port>`.
 */
export function resolveClientApiUrl(
  explicitUrl?: string,
  defaultPort: number = PORTS.server,
): string {
  const trimmed = explicitUrl?.trim();
  if (trimmed) {
    return trimmed.replace(/\/+$/, "");
  }

  const win = (globalThis as GlobalWithWindow).window;
  const hostname = win?.location?.hostname;
  if (hostname) {
    const protocol = win.location?.protocol === "https:" ? "https:" : "http:";
    return `${protocol}//${hostname}:${defaultPort}`;
  }

  return `http://localhost:${defaultPort}`;
}
