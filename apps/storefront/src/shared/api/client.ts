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
