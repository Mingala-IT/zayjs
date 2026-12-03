import { ADMIN_API_URL, ApiError } from "@/shared/api/client";

export interface AuthSessionUser {
  id: string;
  email: string;
  name?: string;
  role?: string;
}

export const authApi = {
  async getSession(): Promise<AuthSessionUser | null> {
    try {
      const res = await fetch(`${ADMIN_API_URL}/auth/get-session`, {
        credentials: "include",
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { user?: AuthSessionUser | null };
      return data.user ?? null;
    } catch {
      return null;
    }
  },

  async signInEmail(email: string, password: string): Promise<void> {
    const res = await fetch(`${ADMIN_API_URL}/auth/sign-in/email`, {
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
  },

  async signUpEmail(name: string, email: string, password: string): Promise<void> {
    const res = await fetch(`${ADMIN_API_URL}/auth/sign-up/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ name, email, password }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { message?: string };
      throw new ApiError(res.status, "SIGNUP_FAILED", body.message ?? "Sign up failed");
    }
  },

  async signOut(): Promise<void> {
    await fetch(`${ADMIN_API_URL}/auth/sign-out`, {
      method: "POST",
      credentials: "include",
    }).catch(() => {});
  },
};
