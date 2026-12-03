import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { renderPluginFiles } from "./templates.js";

function toSlug(name: string): string {
  const unscoped = name.includes("/") ? (name.split("/")[1] ?? name) : name;
  return unscoped
    .replace(/^zay-plugin-/, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}

function toCamel(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((part, idx) =>
      idx === 0 ? part : part.charAt(0).toUpperCase() + part.slice(1),
    )
    .join("");
}

async function main(): Promise<void> {
  const rawName = process.argv[2];
  const targetArg = process.argv[3];

  if (!rawName || rawName === "--help" || rawName === "-h") {
    console.log("Usage: create-zay-plugin <plugin-name> [target-directory]");
    console.log("Example: npx create-zay-plugin zay-plugin-loyalty");
    process.exit(rawName ? 0 : 1);
  }

  const slug = toSlug(rawName);
  const camelName = toCamel(slug) || "custom";
  const targetDir = resolve(targetArg ?? slug);

  const files = renderPluginFiles({
    packageName: rawName,
    slug,
    camelName,
  });

  for (const [relPath, content] of Object.entries(files)) {
    const absPath = join(targetDir, relPath);
    await mkdir(dirname(absPath), { recursive: true });
    await writeFile(absPath, content, "utf8");
  }

  console.log(`Created Zay plugin "${rawName}" at ${targetDir}`);
  console.log("Next steps:");
  console.log(`  cd ${targetDir}`);
  console.log("  pnpm install && pnpm build");
}

main().catch((err) => {
  console.error("[create-zay-plugin] Failed:", err);
  process.exit(1);
});
