/**
 * Shared normalization utilities used by both `ModuleLoader` and `PluginLoader`.
 */

export type DependencySpec = string[] | Record<string, string>;

/**
 * Normalizes a sub-router base path to a canonical leading-slash form (e.g. `"/loyalty"` or `"/"`).
 */
export function normalizeRoutePath(basePath: string): string {
  const trimmed = basePath.trim().replace(/^\/+|\/+$/g, "");
  return trimmed.length > 0 ? `/${trimmed}` : "/";
}

/**
 * Normalizes array or record dependency declarations into a `{ [name]: semverRange }` map.
 */
export function normalizeDependencies(
  dependencies?: DependencySpec,
): Record<string, string> {
  if (!dependencies) return {};
  if (Array.isArray(dependencies)) {
    const normalized: Record<string, string> = {};
    for (const dependencyName of dependencies) {
      normalized[dependencyName] = "*";
    }
    return normalized;
  }
  return { ...dependencies };
}
