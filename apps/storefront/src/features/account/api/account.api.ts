import type {
  CreateCustomerAddressInput,
  CustomerAddressDTO,
  CustomerDTO,
  OrderDTO,
  UpdateCustomerAddressInput,
  UpdateCustomerInput,
} from "@zay/types";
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
        "/auth/store/get-session",
        { credentials: "include" },
      );
      return data.user ?? null;
    } catch {
      return null;
    }
  },

  signIn(payload: { email: string; password: string }) {
    return storeFetch<{ user?: StoreAuthUser }>("/auth/store/sign-in/email", {
      method: "POST",
      credentials: "include",
      body: JSON.stringify(payload),
    });
  },

  signUp(payload: { name: string; email: string; password: string }) {
    return storeFetch<{ user?: StoreAuthUser }>("/auth/store/sign-up/email", {
      method: "POST",
      credentials: "include",
      body: JSON.stringify(payload),
    });
  },

  signOut() {
    return storeFetch("/auth/store/sign-out", {
      method: "POST",
      credentials: "include",
      body: JSON.stringify({}),
    });
  },

  requestPasswordReset(payload: { email: string; redirectTo: string }) {
    return storeFetch("/auth/store/request-password-reset", {
      method: "POST",
      credentials: "include",
      body: JSON.stringify(payload),
    });
  },

  resetPassword(payload: { token: string; newPassword: string }) {
    return storeFetch("/auth/store/reset-password", {
      method: "POST",
      credentials: "include",
      body: JSON.stringify(payload),
    });
  },

  async getCustomerProfile(): Promise<CustomerDTO | null> {
    try {
      const data = await storeFetch<{ customer?: CustomerDTO }>(
        "/store/customers/me",
        { credentials: "include" },
      );
      return data.customer ?? null;
    } catch {
      return null;
    }
  },

  updateCustomerProfile(payload: UpdateCustomerInput) {
    return storeFetch<{ customer: CustomerDTO }>("/store/customers/me", {
      method: "PATCH",
      credentials: "include",
      body: JSON.stringify(payload),
    });
  },

  addAddress(payload: CreateCustomerAddressInput) {
    return storeFetch<{ address: CustomerAddressDTO }>(
      "/store/customers/me/addresses",
      {
        method: "POST",
        credentials: "include",
        body: JSON.stringify(payload),
      },
    );
  },

  updateAddress(addressId: string, payload: UpdateCustomerAddressInput) {
    return storeFetch<{ address: CustomerAddressDTO }>(
      `/store/customers/me/addresses/${encodeURIComponent(addressId)}`,
      {
        method: "PATCH",
        credentials: "include",
        body: JSON.stringify(payload),
      },
    );
  },

  deleteAddress(addressId: string) {
    return storeFetch<{ id: string; deleted: boolean }>(
      `/store/customers/me/addresses/${encodeURIComponent(addressId)}`,
      {
        method: "DELETE",
        credentials: "include",
      },
    );
  },

  listMyOrders() {
    return storeFetch<{ orders: OrderDTO[]; count: number }>("/store/orders", {
      credentials: "include",
    });
  },
};
