import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import type { Plugin } from "vite";

const VIRTUAL_MODULE_ID = "virtual:zay-admin-extensions";
const RESOLVED_VIRTUAL_ID = `\0${VIRTUAL_MODULE_ID}`;

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
}

function extractResolvedPluginSpecifiers(configFilePath: string): string[] {
  if (!existsSync(configFilePath)) return [];
  const raw = readFileSync(configFilePath, "utf8");
  const stripped = stripComments(raw);

  const specifiers = new Set<string>();
  const regex = /\bresolve\s*:\s*["'`]([^"'`]+)["'`]/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(stripped)) !== null) {
    const spec = match[1]?.trim();
    if (spec) specifiers.add(spec);
  }
  return Array.from(specifiers);
}

function hasAdminSubpathExport(specifier: string, repoRoot: string): boolean {
  try {
    const req = createRequire(path.join(repoRoot, "package.json"));
    const pkgJsonPath = req.resolve(`${specifier}/package.json`);
    const pkgJson = JSON.parse(readFileSync(pkgJsonPath, "utf8")) as {
      exports?: Record<string, unknown>;
    };
    return Boolean(pkgJson.exports && "./admin" in pkgJson.exports);
  } catch {
    return false;
  }
}

function discoverLocalExtensionFiles(adminSrcDir: string): string[] {
  const extDir = path.join(adminSrcDir, "extensions");
  if (!existsSync(extDir)) return [];
  return readdirSync(extDir)
    .filter((f) => /\.(ts|tsx)$/.test(f) && !f.endsWith(".d.ts"))
    .sort()
    .map((f) => path.join(extDir, f));
}

/**
 * Vite plugin implementing Admin UI extension auto-discovery.
 *
 * Scans:
 * 1. Active `{ resolve: "<pkg>" }` declarations in `zay.config.ts` whose
 *    `package.json` exposes an `"./admin"` subpath export.
 * 2. Local project extensions in `apps/admin/src/extensions/*.{ts,tsx}`.
 *
 * Exposes `virtual:zay-admin-extensions` exporting `discoveredAdminExtensions`.
 */
export function zayAdminPlugins(options?: {
  repoRoot?: string;
  adminSrcDir?: string;
}): Plugin {
  const repoRoot = options?.repoRoot ?? path.resolve(__dirname, "../..");
  const adminSrcDir = options?.adminSrcDir ?? path.resolve(__dirname, "./src");
  const configFilePath = path.join(repoRoot, "zay.config.ts");

  return {
    name: "zay-admin-plugins",

    resolveId(id) {
      if (id === VIRTUAL_MODULE_ID) {
        return RESOLVED_VIRTUAL_ID;
      }
      return null;
    },

    load(id) {
      if (id !== RESOLVED_VIRTUAL_ID) return null;

      const pluginImports: string[] = [];

      for (const specifier of extractResolvedPluginSpecifiers(configFilePath)) {
        if (hasAdminSubpathExport(specifier, repoRoot)) {
          pluginImports.push(`${specifier}/admin`);
        }
      }

      for (const localFile of discoverLocalExtensionFiles(adminSrcDir)) {
        pluginImports.push(localFile);
      }

      if (pluginImports.length === 0) {
        return "export const discoveredAdminExtensions = [];\n";
      }

      const importLines = pluginImports.map(
        (target, idx) => `import * as ext_${idx} from ${JSON.stringify(target)};`,
      );
      const listItems = pluginImports.map(
        (_target, idx) => `ext_${idx}.default ?? ext_${idx}.adminExtension`,
      );

      return [
        ...importLines,
        `export const discoveredAdminExtensions = [${listItems.join(", ")}].filter(Boolean);`,
        "",
      ].join("\n");
    },

    configureServer(server) {
      server.watcher.add(configFilePath);
      server.watcher.on("change", (changedFile) => {
        if (path.resolve(changedFile) === path.resolve(configFilePath)) {
          const mod = server.moduleGraph.getModuleById(RESOLVED_VIRTUAL_ID);
          if (mod) {
            server.moduleGraph.invalidateModule(mod);
          }
          server.ws.send({ type: "full-reload" });
        }
      });
    },
  };
}
