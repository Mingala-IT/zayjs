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
  return slug
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

export function toCamel(slug: string): string {
  const pascal = toPascal(slug);
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
}

export interface ParsedModuleArgs {
  name?: string;
  targetDir?: string;
  distribution: ModuleDistribution;
  force: boolean;
  help: boolean;
}

/** Parses raw CLI arguments without touching the filesystem. */
export function parseModuleArgs(argv: readonly string[]): ParsedModuleArgs {
  const flags = new Set(argv.filter((arg) => arg.startsWith("-")));
  const positional = argv.filter((arg) => !arg.startsWith("-"));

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
  const slug = toSlug(options.name) || "custom";
  const distribution = options.distribution ?? "private";
  const targetDir = resolve(options.targetDir ?? slug);

  if (!options.force && (await isDirectoryNonEmpty(targetDir))) {
    throw new NonEmptyTargetDirectoryError(targetDir);
  }

  const files = renderModuleFiles({
    packageName: options.name,
    slug,
    snake: slug.replace(/-/g, "_"),
    pascalName: toPascal(slug) || "Custom",
    camelName: toCamel(slug) || "custom",
    distribution,
  });

  for (const [relativePath, content] of Object.entries(files)) {
    const absolutePath = join(targetDir, relativePath);
    await mkdir(dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, content, "utf8");
  }

  return { targetDir, distribution, files: Object.keys(files).sort() };
}
