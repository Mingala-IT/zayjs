export const ADMIN_API_URL =
  (import.meta.env.VITE_ZAY_SERVER_URL as string | undefined) ?? "http://localhost:9000";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

let activeDevRole = "super_admin";

export function setApiDevRole(role: string): void {
  activeDevRole = role;
}

export function getApiDevRole(): string {
  return activeDevRole;
}

export function buildQueryString(
  params: Record<string, string | number | boolean | undefined | null>,
): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      qs.set(key, String(value));
    }
  }
  const str = qs.toString();
  return str ? `?${str}` : "";
}

export async function adminFetch<T>(
  path: string,
  init: RequestInit = {},
  roleOverride?: string,
): Promise<T> {
  const headers = new Headers(init.headers);
  const role = roleOverride ?? activeDevRole;
  if (role) headers.set("x-zay-role", role);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${ADMIN_API_URL}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as {
      message?: string;
      error?: string;
    };
    throw new ApiError(
      res.status,
      body.error ?? `HTTP_${res.status}`,
      body.message ?? body.error ?? `Request failed (${res.status})`,
    );
  }

  return (await res.json()) as T;
}

export interface UploadedFileDTO {
  key: string;
  url: string;
  size: number;
  mimeType: string;
}

export async function uploadAdminFile(
  file: File,
  folder = "products",
): Promise<UploadedFileDTO> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("folder", folder);

  const res = await adminFetch<{ file: UploadedFileDTO }>("/admin/uploads", {
    method: "POST",
    body: formData,
  });

  const url = res.file.url.startsWith("http")
    ? res.file.url
    : `${ADMIN_API_URL}${res.file.url}`;
  return { ...res.file, url };
}
