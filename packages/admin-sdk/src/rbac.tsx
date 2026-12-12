import type { PermissionString } from "@zay/types";
import { createContext, type ReactNode, useContext, useMemo } from "react";

export function hasPermissionMatch(
  grantedList: readonly PermissionString[],
  required: PermissionString,
): boolean {
  const [reqRes, reqAct] = required.split(":");
  return grantedList.some((granted) => {
    if (granted === "*" || granted === required) return true;
    const [gRes, gAct] = granted.split(":");
    if (!gRes || !reqRes) return false;
    return (gRes === "*" || gRes === reqRes) && (gAct === "*" || gAct === reqAct);
  });
}

export interface RbacContextValue {
  permissions: PermissionString[];
  roleLabel?: string;
}

const RbacContext = createContext<RbacContextValue>({
  permissions: [],
});

export interface RbacProviderProps {
  permissions: PermissionString[];
  roleLabel?: string;
  children?: ReactNode;
}

export function RbacProvider({ permissions, roleLabel, children }: RbacProviderProps) {
  const value = useMemo<RbacContextValue>(
    () => ({ permissions, roleLabel }),
    [permissions, roleLabel],
  );
  return <RbacContext.Provider value={value}>{children}</RbacContext.Provider>;
}

export function useRbac(): RbacContextValue {
  return useContext(RbacContext);
}

export function useCanPermission(permission?: PermissionString): boolean {
  const { permissions } = useRbac();
  if (!permission) return true;
  return hasPermissionMatch(permissions, permission);
}

export interface PermissionGateProps {
  permission: PermissionString;
  fallback?: ReactNode;
  children: ReactNode;
}

export function PermissionGate({ permission, fallback = null, children }: PermissionGateProps) {
  const allowed = useCanPermission(permission);
  return <>{allowed ? children : fallback}</>;
}
