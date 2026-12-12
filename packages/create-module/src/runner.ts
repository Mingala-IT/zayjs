import { mkdir, readdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { renderModuleFiles } from "./templates.js";

export type ModuleDistribution = "private" | "public";

export interface CreateModuleOptions {
  /** Module name, e.g. `restaurant` or `@acme/zay-module-loyalty`. */
  name: string;
  /** Output directory; defaults to the derived slug relative to the cwd. */
  targetDir?: string;
  distribution?: ModuleDistribution;
  /** Allow writing into an existing non-empty directory. */
  force?: boolean;
}

export interface CreateModuleResult {
  targetDir: string;
  distribution: ModuleDistribution;
  files: string[];
}

export class InvalidModuleArgumentsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidModuleArgumentsError";
  }
}

export class NonEmptyTargetDirectoryError extends Error {
  readonly targetDir: string;

  constructor(targetDir: string) {
    super(
      `Target directory "${targetDir}" already exists and is not empty. ` +
        "Choose an empty directory or re-run with --force to overwrite generated files.",
    );
    this.name = "NonEmptyTargetDirectoryError";
    this.targetDir = targetDir;
  }
}

export function toSlug(name: string): string {
  const unscoped = name.includes("/") ? (name.split("/")[1] ?? name) : name;
  return unscoped
    .replace(/^zay-module-/, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}

export function toPascal(slug: string): string {
  const joined = slug
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
  if (!joined) return "Custom";
  return /^[0-9]/.test(joined) ? `Mod${joined}` : joined;
}

export function toCamel(slug: string): string {
  const pascal = toPascal(slug);
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
}

const KNOWN_FLAGS = new Set(["--public", "--private", "--force", "--help", "-h"]);

export interface ParsedModuleArgs {
  name?: string;
  targetDir?: string;
  distribution: ModuleDistribution;
  force: boolean;
  help: boolean;
}

/** Parses raw CLI arguments without touching the filesystem. */
export function parseModuleArgs(argv: readonly string[]): ParsedModuleArgs {
  const flags = new Set<string>();
  const positional: string[] = [];

  for (const arg of argv) {
    if (arg.startsWith("-")) {
      if (!KNOWN_FLAGS.has(arg)) {
        throw new InvalidModuleArgumentsError(`Unknown flag "${arg}".`);
      }
      flags.add(arg);
    } else {
      positional.push(arg);
    }
  }

  if (flags.has("--public") && flags.has("--private")) {
    throw new InvalidModuleArgumentsError("Cannot specify both --public and --private.");
  }

  if (positional.length > 2) {
    throw new InvalidModuleArgumentsError(
      `Unexpected extra positional argument "${positional[2]}".`,
    );
  }

  return {
    name: positional[0],
    targetDir: positional[1],
    distribution: flags.has("--public") ? "public" : "private",
    force: flags.has("--force"),
    help: flags.has("--help") || flags.has("-h"),
  };
}

async function isDirectoryNonEmpty(targetDir: string): Promise<boolean> {
  try {
    const entries = await readdir(targetDir);
    return entries.length > 0;
  } catch (error) {
    if (error instanceof Error && (error as NodeJS.ErrnoException).code === "ENOENT") {
      return false;
    }
    throw error;
  }
}

/** Scaffolds a ZayJS custom business module on disk. */
export async function createModule(options: CreateModuleOptions): Promise<CreateModuleResult> {
  const trimmedName = options.name.trim();
  const slug = toSlug(trimmedName);
  if (!trimmedName || !slug) {
    throw new InvalidModuleArgumentsError(
      `Invalid module name "${options.name}". Provide an alphanumeric module or package name.`,
    );
  }
  const distribution = options.distribution ?? "private";
  const targetDir = resolve(options.targetDir ?? slug);

  if (!options.force && (await isDirectoryNonEmpty(targetDir))) {
    throw new NonEmptyTargetDirectoryError(targetDir);
  }

  const files = renderModuleFiles({
    packageName: trimmedName,
    slug,
    snake: slug.replace(/-/g, "_"),
    pascalName: toPascal(slug),
    camelName: toCamel(slug),
    distribution,
  });

  for (const [relativePath, content] of Object.entries(files)) {
    const absolutePath = join(targetDir, relativePath);
    await mkdir(dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, content, "utf8");
  }

  return { targetDir, distribution, files: Object.keys(files).sort() };
}
