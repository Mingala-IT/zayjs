import { resolveClientApiUrl } from "@zay/config/client";
import { buildQueryString, createZaySDK, ZayApiError, type UploadedFileDTO } from "@zay/js-sdk";

export function getAdminApiUrl(): string {
  return resolveClientApiUrl(import.meta.env.VITE_ZAY_SERVER_URL as string | undefined);
}

export const ADMIN_API_URL = getAdminApiUrl();

export { buildQueryString, ZayApiError };
export type { UploadedFileDTO };

/**
 * Shared `@zay/js-sdk` instance for Admin Console cookie sessions.
 */
export const adminSdk = createZaySDK({
  baseUrl: ADMIN_API_URL,
  auth: { mode: "cookie" },
});

/**
 * @deprecated Prefer typed SDK resources (`adminSdk.admin.*` / `adminSdk.auth.*`) for all built-in routes.
 * Use `adminSdk.client.request()` only for dynamic third-party custom module endpoints.
 */
export async function adminFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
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

  return adminSdk.client.request<T>(method, path, parsedBody, {
    headers,
    signal: init.signal ?? undefined,
  });
}

export async function uploadAdminFile(file: File, folder = "products"): Promise<UploadedFileDTO> {
  const res = await adminSdk.admin.uploads.upload(file, folder);
  const url = res.file.url.startsWith("http") ? res.file.url : `${ADMIN_API_URL}${res.file.url}`;
  return { ...res.file, url };
}
