import { resolveClientApiUrl } from "@zay/config/client";
import {
  buildQueryString,
  createZaySDK,
  type UploadedFileDTO,
  ZayApiError,
} from "@zay/js-sdk";

export function getAdminApiUrl(): string {
  return resolveClientApiUrl(
    import.meta.env.ZAY_CONSOLE_API_URL as string | undefined,
  );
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

export async function uploadAdminFile(
  file: File,
  folder = "products",
): Promise<UploadedFileDTO> {
  const res = await adminSdk.admin.uploads.upload(file, folder);
  const url = res.file.url.startsWith("http")
    ? res.file.url
    : `${ADMIN_API_URL}${res.file.url}`;
  return { ...res.file, url };
}
