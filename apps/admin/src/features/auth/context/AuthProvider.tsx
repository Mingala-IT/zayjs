import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { RbacProvider } from "@zay/admin-sdk";
import type { PermissionString } from "@zay/types";
import { setApiDevRole } from "@/shared/api/client";
import { authApi, type AuthSessionUser } from "../api/auth.api";

export const ROLE_PRESETS: Record<
  string,
  { label: string; permissions: PermissionString[] }
> = {
  super_admin: { label: "Super Admin", permissions: ["*"] },
  store_manager: {
    label: "Store Manager",
    permissions: [
      "orders:*",
      "products:*",
      "customers:*",
      "inventory:*",
      "fulfillment:*",
      "settings:read",
    ],
  },
  fulfillment_staff: {
    label: "Fulfillment Staff",
    permissions: ["orders:read", "inventory:*", "fulfillment:*"],
  },
  viewer: {
    label: "Read-Only Viewer",
    permissions: ["orders:read", "products:read", "customers:read", "inventory:read"],
  },
};

export interface AuthContextValue {
  user: AuthSessionUser | null;
  roleKey: string;
  setRoleKey: (next: string) => void;
  signInEmail: (email: string, password: string) => Promise<void>;
  signUpEmail: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const ROLE_STORAGE_KEY = "zay_admin_dev_role";

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthSessionUser | null>(null);
  const [roleKey, setRoleKeyState] = useState<string>(() => {
    const saved = window.localStorage.getItem(ROLE_STORAGE_KEY) ?? "super_admin";
    const valid = saved in ROLE_PRESETS ? saved : "super_admin";
    setApiDevRole(valid);
    return valid;
  });

  const setRoleKey = useCallback(
    (next: string) => {
      setApiDevRole(next);
      window.localStorage.setItem(ROLE_STORAGE_KEY, next);
      setRoleKeyState(next);
      // Clear cached data from the previous RBAC permission scope
      void queryClient.invalidateQueries();
    },
    [queryClient],
  );

  const refreshSession = useCallback(async () => {
    const sessionUser = await authApi.getSession();
    setUser(sessionUser);
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const signInEmail = useCallback(
    async (email: string, password: string) => {
      await authApi.signInEmail(email, password);
      await refreshSession();
      void queryClient.invalidateQueries();
    },
    [queryClient, refreshSession],
  );

  const signUpEmail = useCallback(
    async (name: string, email: string, password: string) => {
      await authApi.signUpEmail(name, email, password);
      await refreshSession();
      void queryClient.invalidateQueries();
    },
    [queryClient, refreshSession],
  );

  const signOut = useCallback(async () => {
    await authApi.signOut();
    setUser(null);
    void queryClient.invalidateQueries();
  }, [queryClient]);

  const activePreset = ROLE_PRESETS[roleKey] ?? ROLE_PRESETS.viewer!;

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      roleKey,
      setRoleKey,
      signInEmail,
      signUpEmail,
      signOut,
      isAuthenticated: Boolean(user || roleKey),
    }),
    [roleKey, setRoleKey, signInEmail, signOut, signUpEmail, user],
  );

  return (
    <AuthContext.Provider value={value}>
      <RbacProvider permissions={activePreset.permissions} roleLabel={activePreset.label}>
        {children}
      </RbacProvider>
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
