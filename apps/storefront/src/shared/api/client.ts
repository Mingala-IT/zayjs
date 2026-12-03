import { resolveClientApiUrl } from "@zay/config/client";

export function getStoreApiUrl(): string {
  return resolveClientApiUrl(process.env.NEXT_PUBLIC_ZAY_SERVER_URL);
}

export const STORE_API_URL = getStoreApiUrl();

export class StoreApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "StoreApiError";
    this.status = status;
  }
}

export async function storeFetch<T>(
  path: string,
  init: RequestInit = {},
  baseUrl?: string,
): Promise<T> {
  const resolvedBaseUrl = baseUrl ?? getStoreApiUrl();
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${resolvedBaseUrl}${path}`, {
    ...init,
    headers,
    cache: init.cache ?? "no-store",
    credentials: typeof window !== "undefined" ? "include" : undefined,
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: string };
    throw new StoreApiError(res.status, body.message ?? `HTTP ${res.status}`);
  }

  return (await res.json()) as T;
}
