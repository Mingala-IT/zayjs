import type { z } from "zod";
import { respond } from "./response/index.js";
import {
  moduleManifestSchema,
  type LoadedModuleSummary,
  type ModuleManifest,
  type ModuleMigrationPlan,
  type PermissionString,
  type RbacPrincipal,
  type RbacServiceLike,
  type ZayModule,
} from "@zay/types";

export const ZAY_MODULE_SDK_VERSION = "0.1.0";

export * from "@zay/types";

/**
 * Derive a deterministic SQL table prefix for a custom business module.
 * Example: `"restaurant"` -> `"mod_restaurant_"`,
 * `"@acme/zay-module-loyalty"` -> `"mod_acme_zay_module_loyalty_"`.
 */
export function deriveModuleTablePrefix(moduleName: string): string {
  const sanitized = moduleName
    .trim()
    .toLowerCase()
    .replace(/^@/, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return `mod_${sanitized || "custom"}_`;
}

/**
 * Validate a module manifest against the official `@zay/module-sdk` schema.
 */
export function validateModuleManifest(manifest: ModuleManifest): ModuleManifest {
  const parsed = moduleManifestSchema.parse(manifest);
  return {
    ...manifest,
    ...parsed,
    distribution: parsed.distribution ?? "private",
    tablePrefix: parsed.tablePrefix ?? manifest.tablePrefix ?? deriveModuleTablePrefix(parsed.name),
  };
}

/**
 * Validate module options against an optional Zod configuration schema.
 * Produces actionable error messages naming the failing module and field paths.
 */
export function validateModuleConfig<TConfig>(
  schema: z.ZodType<TConfig> | undefined,
  rawConfig: unknown,
  moduleName: string,
): TConfig {
  if (!schema) {
    return (rawConfig ?? {}) as TConfig;
  }

  const parsed = schema.safeParse(rawConfig ?? {});
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid configuration for module "${moduleName}": ${details}`);
  }
  return parsed.data;
}

/**
 * Define a custom ZayJS business module (private or public) using the unified SDK contract.
 */
export function defineModule<TRouter = unknown, TConfig = Record<string, unknown>>(
  moduleDef: ZayModule<TRouter, TConfig>,
): ZayModule<TRouter, TConfig> {
  const normalizedManifest = validateModuleManifest(moduleDef.manifest);
  return {
    ...moduleDef,
    manifest: normalizedManifest,
  };
}

/**
 * @internal Framework runtime registry tracking loaded custom business modules and their migration plans.
 *
 * Used internally by `@zay/core`'s `ModuleLoader`. Custom module authors should not
 * instantiate `ModuleRegistry` directly; use `defineModule()` and `ModuleContext` instead.
 */
export class ModuleRegistry {
  private readonly summaries = new Map<string, LoadedModuleSummary>();

  register(summary: LoadedModuleSummary): void {
    if (this.summaries.has(summary.name)) {
      throw new Error(`Duplicate module registration in ModuleRegistry: "${summary.name}"`);
    }
    this.summaries.set(summary.name, summary);
  }

  unregister(name: string): void {
    this.summaries.delete(name);
  }

  has(name: string): boolean {
    return this.summaries.has(name);
  }

  get(name: string): LoadedModuleSummary | undefined {
    return this.summaries.get(name);
  }

  list(): LoadedModuleSummary[] {
    return Array.from(this.summaries.values());
  }

  getMigrationPlans(): ModuleMigrationPlan[] {
    return this.list().map((m) => m.migrationPlan);
  }

  clear(): void {
    this.summaries.clear();
  }
}

/**
 * Framework-agnostic RBAC route guard for custom business module Admin routes.
 * Enforces `401` when unauthenticated and `403` when missing `permission`.
 */
export function requireModulePermission(rbac: RbacServiceLike, permission: PermissionString) {
  return async (
    c: {
      get(key: "principal"): RbacPrincipal | null | undefined;
      json(data: unknown, status?: number): Response;
      body?: (data: null, status?: number) => Response;
    },
    next: () => Promise<void>,
  ): Promise<Response | undefined> => {
    const principal = c.get("principal");
    if (!principal) {
      return respond.error(c as unknown as Parameters<typeof respond.error>[0], {
        status: 401,
        code: "UNAUTHORIZED",
        message: "Authentication required for admin endpoint.",
        details: { requiredPermission: permission },
      });
    }

    if (!rbac.hasPermission(principal, permission)) {
      return respond.error(c as unknown as Parameters<typeof respond.error>[0], {
        status: 403,
        code: "FORBIDDEN",
        message: `Missing required permission "${permission}".`,
        details: { requiredPermission: permission },
      });
    }

    await next();
  };
}

export {
  respond,
  buildPaginationMetadata,
  extractRequestId,
  normalizeErrorResponse,
  type ApiErrorBody,
  type ApiErrorResponse,
  type ApiListResponse,
  type ApiPaginationMetadata,
  type ApiSuccessResponse,
  type HttpErrorStatus,
  type HttpSuccessStatus,
  type ListMetadataInput,
  type RespondErrorInput,
  type ResponseContextLike,
} from "./response/index.js";
