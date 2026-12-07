import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { renderModuleFiles } from "./templates.js";

function toSlug(name: string): string {
  const unscoped = name.includes("/") ? (name.split("/")[1] ?? name) : name;
  return unscoped
    .replace(/^zay-module-/, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}

function toPascal(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

function toCamel(slug: string): string {
  const pascal = toPascal(slug);
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const flags = new Set(args.filter((a) => a.startsWith("-")));
  const positional = args.filter((a) => !a.startsWith("-"));

  const rawName = positional[0];
  const targetArg = positional[1];

  if (!rawName || flags.has("--help") || flags.has("-h")) {
    console.log("Usage: create-zay-module <module-name> [target-directory] [--public|--private]");
    console.log(
      "Example (private local): npx create-zay-module restaurant ./src/modules/restaurant",
    );
    console.log(
      "Example (public package): npx create-zay-module @acme/zay-module-loyalty --public",
    );
    process.exit(rawName ? 0 : 1);
  }

  const distribution = flags.has("--public") ? "public" : "private";
  const slug = toSlug(rawName) || "custom";
  const snake = slug.replace(/-/g, "_");
  const pascalName = toPascal(slug) || "Custom";
  const camelName = toCamel(slug) || "custom";
  const targetDir = resolve(targetArg ?? slug);

  const files = renderModuleFiles({
    packageName: rawName,
    slug,
    snake,
    pascalName,
    camelName,
    distribution,
  });

  for (const [relPath, content] of Object.entries(files)) {
    const absPath = join(targetDir, relPath);
    await mkdir(dirname(absPath), { recursive: true });
    await writeFile(absPath, content, "utf8");
  }

  console.log(`Created ZayJS ${distribution} module "${rawName}" at ${targetDir}`);
  console.log("Next steps:");
  console.log(`  cd ${targetDir}`);
  console.log("  pnpm install && pnpm test && pnpm build");
}

main().catch((err) => {
  console.error("[create-zay-module] Failed:", err);
  process.exit(1);
});
