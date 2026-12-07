import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const docsRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(docsRoot, "../..");
const contentRoot = path.join(docsRoot, "content", "docs");
const srcRoot = path.join(docsRoot, "src");

const PLANNED_PACKAGES = new Set(["@zay/storage-s3", "@zay/notify-email"]);
const errors = [];

function walk(dir, extFilter) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walk(full, extFilter));
    } else if (!extFilter || extFilter(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

// 1. Collect actual workspace package names and CLI binaries
const workspacePackages = new Set();
const workspaceBins = new Set();
for (const group of ["packages", "plugins", "apps"]) {
  const groupDir = path.join(repoRoot, group);
  if (!fs.existsSync(groupDir)) continue;
  for (const entry of fs.readdirSync(groupDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const pkgPath = path.join(groupDir, entry.name, "package.json");
    if (!fs.existsSync(pkgPath)) continue;
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
    if (pkg.name) workspacePackages.add(pkg.name);
    if (pkg.bin && typeof pkg.bin === "object") {
      for (const binName of Object.keys(pkg.bin)) {
        workspaceBins.add(binName);
      }
    }
  }
}

// 2. Validate meta.json entries
for (const metaPath of walk(contentRoot, (n) => n === "meta.json")) {
  const dir = path.dirname(metaPath);
  const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
  for (const page of meta.pages ?? []) {
    if (typeof page !== "string" || page.startsWith("---")) continue;
    const asFile = path.join(dir, `${page}.mdx`);
    const asDir = path.join(dir, page);
    if (!fs.existsSync(asFile) && !fs.existsSync(asDir)) {
      errors.push(
        `meta.json entry "${page}" in ${path.relative(docsRoot, metaPath)} has no matching .mdx or directory`,
      );
    }
  }
}

// 3. Collect valid /docs/* routes
const validRoutes = new Set(["/docs"]);
const mdxFiles = walk(contentRoot, (n) => n.endsWith(".mdx"));
for (const mdx of mdxFiles) {
  const rel = path.relative(contentRoot, mdx).replace(/\.mdx$/, "");
  if (rel === "index") {
    validRoutes.add("/docs");
  } else if (rel.endsWith("/index")) {
    validRoutes.add(`/docs/${rel.slice(0, -"/index".length)}`);
  } else {
    validRoutes.add(`/docs/${rel}`);
  }
}

// 4. Validate internal links, package names, and CLI commands
const checkFiles = [...mdxFiles, ...walk(srcRoot, (n) => n.endsWith(".ts") || n.endsWith(".tsx"))];

for (const file of checkFiles) {
  const content = fs.readFileSync(file, "utf8");
  const rel = path.relative(docsRoot, file);

  // Check /docs/... links (in markdown/HTML/TSX)
  for (const match of content.matchAll(/(?:href=["']|\]\()(\/docs(?:\/[a-z0-9-]+)*)/g)) {
    const route = match[1];
    if (!validRoutes.has(route)) {
      errors.push(`Broken internal docs link "${route}" in ${rel}`);
    }
  }

  // Check @zay/* package references in MDX
  if (file.endsWith(".mdx")) {
    for (const match of content.matchAll(/@zay\/[a-z0-9-]+/g)) {
      const pkgName = match[0];
      if (!workspacePackages.has(pkgName) && !PLANNED_PACKAGES.has(pkgName)) {
        errors.push(`Unknown package reference "${pkgName}" in ${rel}`);
      }
    }

    // Check npx create-zay-* CLI invocations
    for (const match of content.matchAll(/npx\s+(create-zay-[a-z0-9-]+)/g)) {
      const binName = match[1];
      if (!workspaceBins.has(binName)) {
        errors.push(`Unknown CLI binary "${binName}" in ${rel}`);
      }
    }
  }
}

if (errors.length > 0) {
  console.error(`Docs verification failed:\n${errors.map((e) => `  - ${e}`).join("\n")}`);
  process.exit(1);
}

console.log(
  `[verify-docs] OK: ${mdxFiles.length} MDX files, ${validRoutes.size} routes, ${workspacePackages.size} workspace packages verified.`,
);
