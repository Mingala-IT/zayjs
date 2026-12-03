import type { PermissionString } from "@zay/types";
import { ADMIN_API_URL, ApiError } from "@/shared/api/client";

export interface AuthSessionUser {
  id: string;
  email: string;
  name?: string;
  role?: string;
  roles?: string[];
}

export interface AdminSessionPayload {
  user: AuthSessionUser;
  roles: string[];
  roleLabel: string;
  permissions: PermissionString[];
}

export interface AdminAuthStatus {
  hasAdmin: boolean;
  authEnabled: boolean;
}

export const authApi = {
  async getStatus(): Promise<AdminAuthStatus> {
    const res = await fetch(`${ADMIN_API_URL}/auth/admin/status`, {
      credentials: "include",
    });
    if (!res.ok) {
      return { hasAdmin: true, authEnabled: true };
    }
    return (await res.json()) as AdminAuthStatus;
  },

  async getAdminSession(): Promise<AdminSessionPayload | null> {
    try {
      const res = await fetch(`${ADMIN_API_URL}/auth/admin/me`, {
        credentials: "include",
      });
      if (!res.ok) return null;
      return (await res.json()) as AdminSessionPayload;
    } catch {
      return null;
    }
  },

  async setupFirstAdmin(
    name: string,
    email: string,
    password: string,
  ): Promise<AdminSessionPayload> {
    const res = await fetch(`${ADMIN_API_URL}/auth/admin/setup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ name, email, password }),
    });
    const body = (await res.json().catch(() => ({}))) as Partial<AdminSessionPayload> & {
      message?: string;
      error?: string;
    };
    if (!res.ok || !body.user) {
      throw new ApiError(
        res.status,
        body.error ?? "SETUP_FAILED",
        body.message ?? "Could not create initial admin account",
      );
    }
    return body as AdminSessionPayload;
  },

  async signInEmail(email: string, password: string): Promise<AdminSessionPayload> {
    const res = await fetch(`${ADMIN_API_URL}/auth/admin/sign-in/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { message?: string };
      throw new ApiError(
        res.status,
        "AUTH_FAILED",
        body.message ?? "Invalid email or password",
      );
    }

    const meRes = await fetch(`${ADMIN_API_URL}/auth/admin/me`, {
      credentials: "include",
    });
    const meBody = (await meRes.json().catch(() => ({}))) as Partial<AdminSessionPayload> & {
      message?: string;
      error?: string;
    };
    if (!meRes.ok || !meBody.user) {
      await fetch(`${ADMIN_API_URL}/auth/admin/sign-out`, {
        method: "POST",
        credentials: "include",
      }).catch(() => {});
      throw new ApiError(
        meRes.status,
        meBody.error ?? "FORBIDDEN",
        meBody.message ?? "This account does not have admin access",
      );
    }

    return meBody as AdminSessionPayload;
  },

  async signOut(): Promise<void> {
    await fetch(`${ADMIN_API_URL}/auth/admin/sign-out`, {
      method: "POST",
      credentials: "include",
    }).catch(() => {});
  },
};
