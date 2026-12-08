#!/usr/bin/env node
/**
 * Monorepo Import Path & Cycle Guard for ZayJS (TypeScript AST-powered)
 *
 * Enforces across packages, plugins, and apps:
 * 1. Zero >= 2-level (../../) relative imports in src/
 *    (except explicitly allowlisted workspace-root config imports).
 * 2. Zero self-package imports (e.g. importing @zay/core from inside @zay/core).
 * 3. Zero cross-package relative imports traversing outside a package root.
 * 4. Zero runtime circular dependencies across packages, plugins, and apps.
 */
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const ROOT = process.cwd();
const WORKSPACE_ROOTS = ["packages", "apps", "plugins"];
const IGNORED_DIRS = new Set([
  "node_modules",
  "dist",
  ".next",
  ".turbo",
  ".source",
  "build",
  "drizzle",
  "uploads",
]);

/** Explicitly approved relative imports that intentionally cross package roots. */
const ALLOWLIST = new Set([
  "apps/server/src/index.ts::../../../zay.config.js",
]);

const errors = [];

function walkFiles(dir, files = []) {
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, files);
    } else if (/\.(ts|tsx|mts)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

/**
 * Parses static imports, re-exports, type-only imports, and dynamic `import("...")`
 * expressions using the TypeScript Compiler API AST.
 */
function parseImportSpecifiersAst(filePath, content) {
  const scriptKind = filePath.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sourceFile = ts.createSourceFile(
    filePath,
    content,
    ts.ScriptTarget.Latest,
    false,
    scriptKind,
  );
  const results = [];

  function visit(node) {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const clause = node.importClause;
      let isTypeOnly = Boolean(clause?.isTypeOnly);
      if (
        !isTypeOnly &&
        clause &&
        !clause.name &&
        clause.namedBindings &&
        ts.isNamedImports(clause.namedBindings) &&
        clause.namedBindings.elements.length > 0 &&
        clause.namedBindings.elements.every((el) => el.isTypeOnly)
      ) {
        isTypeOnly = true;
      }
      results.push({ spec: node.moduleSpecifier.text, isTypeOnly });
    } else if (
      ts.isExportDeclaration(node) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      let isTypeOnly = Boolean(node.isTypeOnly);
      if (
        !isTypeOnly &&
        node.exportClause &&
        ts.isNamedExports(node.exportClause) &&
        node.exportClause.elements.length > 0 &&
        node.exportClause.elements.every((el) => el.isTypeOnly)
      ) {
        isTypeOnly = true;
      }
      results.push({ spec: node.moduleSpecifier.text, isTypeOnly });
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length === 1 &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      results.push({ spec: node.arguments[0].text, isTypeOnly: false });
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return results;
}

function resolvePackageImport(pkgDir, pkgImports, spec) {
  if (!pkgImports || !spec.startsWith("#")) return null;
  if (typeof pkgImports[spec] === "string") {
    const candidate = path.resolve(pkgDir, pkgImports[spec]);
    return fs.existsSync(candidate) ? candidate : null;
  }
  for (const [pattern, target] of Object.entries(pkgImports)) {
    if (typeof target !== "string" || !pattern.includes("*")) continue;
    const [prefix, suffix] = pattern.split("*");
    if (spec.startsWith(prefix) && spec.endsWith(suffix)) {
      const wildcard = spec.slice(prefix.length, spec.length - suffix.length);
      const candidate = path.resolve(pkgDir, target.replace("*", wildcard));
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return null;
}

function resolveFileCandidates(base) {
  for (const candidate of [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, "index.ts"),
    path.join(base, "index.tsx"),
  ]) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
}

function resolveRelativeFile(fromFile, spec) {
  const base = path.resolve(path.dirname(fromFile), spec.replace(/\.js$/, ""));
  return resolveFileCandidates(base);
}

function resolveAppAlias(srcDir, spec) {
  if (!spec.startsWith("@/")) return null;
  const base = path.resolve(srcDir, spec.slice(2).replace(/\.js$/, ""));
  return resolveFileCandidates(base);
}

function checkRuntimeCycles(pkgDir, pkgName, pkgImports) {
  const srcDir = path.join(pkgDir, "src");
  if (!fs.existsSync(srcDir)) return;

  const files = walkFiles(srcDir).filter((f) => !/\.(test|spec)\.(ts|tsx)$/.test(f));
  const graph = new Map();

  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    const deps = [];
    for (const { spec, isTypeOnly } of parseImportSpecifiersAst(file, content)) {
      if (isTypeOnly) continue;
      let target = null;
      if (spec.startsWith(".")) {
        target = resolveRelativeFile(file, spec);
      } else if (spec.startsWith("#")) {
        target = resolvePackageImport(pkgDir, pkgImports, spec);
      } else if (spec.startsWith("@/")) {
        target = resolveAppAlias(srcDir, spec);
      }
      if (target && target.startsWith(srcDir + path.sep)) {
        deps.push(target);
      }
    }
    graph.set(file, deps);
  }

  const visited = new Set();
  const stack = new Set();
  const seenCycles = new Set();

  function dfs(node, trail) {
    visited.add(node);
    stack.add(node);
    for (const dep of graph.get(node) ?? []) {
      if (!visited.has(dep)) {
        dfs(dep, [...trail, dep]);
      } else if (stack.has(dep)) {
        const idx = trail.indexOf(dep);
        const cycle = trail
          .slice(idx)
          .concat(dep)
          .map((f) => path.relative(srcDir, f))
          .join(" -> ");
        if (!seenCycles.has(cycle)) {
          seenCycles.add(cycle);
          errors.push(`[circular] ${pkgName}: ${cycle}`);
        }
      }
    }
    stack.delete(node);
  }

  for (const node of graph.keys()) {
    if (!visited.has(node)) dfs(node, [node]);
  }
}

let checkedPackages = 0;
let checkedFiles = 0;

for (const root of WORKSPACE_ROOTS) {
  const rootDir = path.join(ROOT, root);
  if (!fs.existsSync(rootDir)) continue;

  for (const dirName of fs.readdirSync(rootDir)) {
    const pkgDir = path.join(rootDir, dirName);
    if (!fs.statSync(pkgDir).isDirectory()) continue;

    const pkgJsonPath = path.join(pkgDir, "package.json");
    let pkgName = `${root}/${dirName}`;
    let pkgImports = null;
    if (fs.existsSync(pkgJsonPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(pkgJsonPath, "utf8"));
        pkgName = parsed.name || pkgName;
        pkgImports = parsed.imports || null;
      } catch {
        // Ignore non-JSON package files
      }
    }

    checkedPackages++;
    const srcDir = path.join(pkgDir, "src");
    const srcFiles = walkFiles(srcDir);

    for (const file of srcFiles) {
      checkedFiles++;
      const relFile = path.relative(ROOT, file).split(path.sep).join("/");
      const isTest = /\.(test|spec)\.(ts|tsx)$/.test(file);
      const content = fs.readFileSync(file, "utf8");

      for (const { spec } of parseImportSpecifiersAst(file, content)) {
        if (ALLOWLIST.has(`${relFile}::${spec}`)) continue;

        if (spec === pkgName || spec.startsWith(`${pkgName}/`)) {
          errors.push(`[self-import] ${relFile}: imports own package "${spec}"`);
          continue;
        }

        if (!spec.startsWith(".")) continue;

        const resolved = path.resolve(path.dirname(file), spec);
        if (!resolved.startsWith(pkgDir + path.sep) && resolved !== pkgDir) {
          errors.push(`[cross-pkg-relative] ${relFile}: "${spec}" escapes ${pkgName}`);
          continue;
        }

        const ups = (spec.match(/\.\.\//g) || []).length;
        if (!isTest && ups >= 2) {
          errors.push(`[deep-relative] ${relFile}: "${spec}" traverses ${ups} levels`);
        }
      }
    }

    // Runtime circular dependency check across packages, plugins, AND apps
    checkRuntimeCycles(pkgDir, pkgName, pkgImports);
  }
}

if (errors.length > 0) {
  console.error(`[check:imports] FAILED with ${errors.length} violation(s):\n`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  `[check:imports] OK (TS AST): ${checkedPackages} workspace packages/plugins/apps, ${checkedFiles} source files verified (0 deep relative imports, 0 self-imports, 0 cycles).`,
);
