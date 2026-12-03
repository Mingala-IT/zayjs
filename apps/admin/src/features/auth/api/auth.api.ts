import type { PermissionString } from "@zay/types";
import { adminFetch, ApiError } from "@/shared/api/client";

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

export interface InvitePreviewDTO {
  email: string;
  roleId: string;
  roleName: string;
  expiresAt: string;
}

export const authApi = {
  async getStatus(): Promise<AdminAuthStatus> {
    try {
      return await adminFetch<AdminAuthStatus>("/auth/admin/status");
    } catch {
      return { hasAdmin: true, authEnabled: true };
    }
  },

  async getAdminSession(): Promise<AdminSessionPayload | null> {
    try {
      return await adminFetch<AdminSessionPayload>("/auth/admin/me");
    } catch {
      return null;
    }
  },

  async setupFirstAdmin(
    name: string,
    email: string,
    password: string,
  ): Promise<AdminSessionPayload> {
    const body = await adminFetch<AdminSessionPayload>("/auth/admin/setup", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    });
    if (!body?.user) {
      throw new ApiError(500, "SETUP_FAILED", "Could not create initial admin account");
    }
    return body;
  },

  async signInEmail(email: string, password: string): Promise<AdminSessionPayload> {
    await adminFetch("/auth/admin/sign-in/email", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    try {
      const me = await adminFetch<AdminSessionPayload>("/auth/admin/me");
      if (!me?.user) {
        throw new ApiError(403, "FORBIDDEN", "This account does not have admin access");
      }
      return me;
    } catch (err) {
      await adminFetch("/auth/admin/sign-out", { method: "POST" }).catch(() => {});
      throw err;
    }
  },

  async getInvitePreview(token: string): Promise<InvitePreviewDTO> {
    const body = await adminFetch<{ invite: InvitePreviewDTO }>(
      `/auth/admin/invite/${encodeURIComponent(token)}`,
    );
    if (!body?.invite) {
      throw new ApiError(404, "INVITE_INVALID", "Invite link is invalid or expired");
    }
    return body.invite;
  },

  async acceptInvite(
    token: string,
    name: string,
    password: string,
  ): Promise<AdminSessionPayload> {
    const body = await adminFetch<AdminSessionPayload>("/auth/admin/accept-invite", {
      method: "POST",
      body: JSON.stringify({ token, name, password }),
    });
    if (!body?.user) {
      throw new ApiError(400, "INVITE_ACCEPT_FAILED", "Could not accept invite");
    }
    return body;
  },

  async requestPasswordReset(email: string, redirectTo: string): Promise<void> {
    await adminFetch("/auth/admin/request-password-reset", {
      method: "POST",
      body: JSON.stringify({ email, redirectTo }),
    });
  },

  async resetPassword(token: string, newPassword: string): Promise<void> {
    await adminFetch("/auth/admin/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, newPassword }),
    });
  },

  async signOut(): Promise<void> {
    await adminFetch("/auth/admin/sign-out", { method: "POST" }).catch(() => {});
  },
};
