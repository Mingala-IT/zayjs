import type { MiddlewareHandler } from "hono";
import type {
  ApiKeyDTO,
  PermissionString,
  RbacPrincipal,
  RbacServiceLike,
} from "@zay/types";

export interface ZayHonoVariables {
  requestId: string;
  principal: RbacPrincipal | null;
  authUser: { id: string; email: string; name?: string; role?: string } | null;
  apiKey: ApiKeyDTO | null;
  scopedSalesChannelIds: string[] | null;
}

export interface ZayHonoEnv {
  Variables: ZayHonoVariables;
}

/**
 * Hono route guard enforcing Zay's Built-In RBAC Rule on every /admin/* endpoint.
 */
export function requirePermission(
  rbac: RbacServiceLike,
  permission: PermissionString,
): MiddlewareHandler<ZayHonoEnv> {
  return async (c, next) => {
    const principal = c.get("principal");
    if (!principal) {
      return c.json(
        {
          error: "UNAUTHORIZED",
          message: "Authentication required for admin endpoint",
          requiredPermission: permission,
        },
        401,
      );
    }

    if (!rbac.hasPermission(principal, permission)) {
      return c.json(
        {
          error: "FORBIDDEN",
          message: `Missing required permission "${permission}"`,
          requiredPermission: permission,
        },
        403,
      );
    }

    await next();
  };
}
