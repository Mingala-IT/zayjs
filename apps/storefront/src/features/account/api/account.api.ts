import type { OrderDTO } from "@zay/types";
import { storeFetch } from "@/shared/api/client";

export interface StoreAuthUser {
  id: string;
  email: string;
  name?: string;
  role?: string;
}

export const accountApi = {
  async getSession(): Promise<StoreAuthUser | null> {
    try {
      const data = await storeFetch<{ user?: StoreAuthUser | null }>(
        "/auth/get-session",
        { credentials: "include" },
      );
      return data.user ?? null;
    } catch {
      return null;
    }
  },

  signIn(payload: { email: string; password: string }) {
    return storeFetch<{ user?: StoreAuthUser }>("/auth/sign-in/email", {
      method: "POST",
      credentials: "include",
      body: JSON.stringify(payload),
    });
  },

  signUp(payload: { name: string; email: string; password: string }) {
    return storeFetch<{ user?: StoreAuthUser }>("/auth/sign-up/email", {
      method: "POST",
      credentials: "include",
      body: JSON.stringify(payload),
    });
  },

  signOut() {
    return storeFetch("/auth/sign-out", {
      method: "POST",
      credentials: "include",
      body: JSON.stringify({}),
    });
  },

  listMyOrders() {
    return storeFetch<{ orders: OrderDTO[]; count: number }>("/store/orders", {
      credentials: "include",
    });
  },
};
