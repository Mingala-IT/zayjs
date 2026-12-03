export type PermissionString = `${string}:${string}` | "*";

export interface PermissionDefinition {
  key: PermissionString;
  description: string;
  module?: string;
}

export interface RoleDefinition {
  id: string;
  name: string;
  description: string;
  permissions: PermissionString[];
  isSystem?: boolean;
}

export interface RbacPrincipal {
  id: string;
  email?: string;
  roles: string[];
  directPermissions?: PermissionString[];
}

export interface RbacServiceLike {
  registerPermissions(definitions: PermissionDefinition[]): void;
  registerRole(role: RoleDefinition): void;
  listPermissions(): PermissionDefinition[];
  listRoles(): RoleDefinition[];
  resolvePermissions(principal: RbacPrincipal): PermissionString[];
  hasPermission(principal: RbacPrincipal | null | undefined, required: PermissionString): boolean;
}
