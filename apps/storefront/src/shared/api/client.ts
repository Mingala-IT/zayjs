import { resolveClientApiUrl } from "@zay/config/client";
import { createZaySDK, ZayApiError, type ZaySDK } from "@zay/js-sdk";

export function getStoreApiUrl(): string {
  return resolveClientApiUrl(process.env.NEXT_PUBLIC_ZAY_SERVER_URL);
}

export const STORE_API_URL = getStoreApiUrl();

export { ZayApiError };

let cachedDefaultUrl: string | null = null;
let cachedDefaultSdk: ZaySDK | null = null;

/**
 * Returns a typed `@zay/js-sdk` instance configured for Storefront cookie sessions.
 * Reuses a cached instance when called with the default API URL.
 */
export function getStoreSdk(baseUrl?: string): ZaySDK {
  const resolvedBaseUrl = baseUrl ?? getStoreApiUrl();
  if (!baseUrl && cachedDefaultSdk && cachedDefaultUrl === resolvedBaseUrl) {
    return cachedDefaultSdk;
  }

  const sdk = createZaySDK({
    baseUrl: resolvedBaseUrl,
    auth: { mode: "cookie" },
  });

  if (!baseUrl) {
    cachedDefaultUrl = resolvedBaseUrl;
    cachedDefaultSdk = sdk;
  }
  return sdk;
}

/**
 * @deprecated Prefer typed SDK resources (`getStoreSdk().store.*` / `getStoreSdk().auth.*`) for all built-in routes.
 * Use `getStoreSdk().client.request()` only for dynamic third-party custom module endpoints.
 */
export async function storeFetch<T>(
  path: string,
  init: RequestInit = {},
  baseUrl?: string,
): Promise<T> {
  const sdk = getStoreSdk(baseUrl);
  const method = (init.method ?? "GET").toUpperCase();
  const headers: Record<string, string> = {};
  if (init.headers) {
    new Headers(init.headers).forEach((value, key) => {
      headers[key] = value;
    });
  }

  let parsedBody: unknown;
  if (typeof init.body === "string") {
    try {
      parsedBody = JSON.parse(init.body);
    } catch {
      parsedBody = init.body;
    }
  } else if (init.body !== undefined && init.body !== null) {
    parsedBody = init.body;
  }

  return sdk.client.request<T>(method, path, parsedBody, {
    headers,
    signal: init.signal ?? undefined,
    cache: init.cache ?? "no-store",
  });
}
