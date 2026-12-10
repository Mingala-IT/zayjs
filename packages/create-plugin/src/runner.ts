import { mkdir, readdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { renderPluginFiles } from "./templates.js";

export interface CreatePluginOptions {
  /** Plugin package name, e.g. `zay-plugin-s3` or `@acme/zay-plugin-stripe`. */
  name: string;
  /** Output directory; defaults to the derived slug relative to the cwd. */
  targetDir?: string;
  /** Allow writing into an existing non-empty directory. */
  force?: boolean;
}

export interface CreatePluginResult {
  targetDir: string;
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
    .replace(/^zay-plugin-/, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}

export function toCamel(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((part, index) => (index === 0 ? part : part.charAt(0).toUpperCase() + part.slice(1)))
    .join("");
}

export interface ParsedPluginArgs {
  name?: string;
  targetDir?: string;
  force: boolean;
  help: boolean;
}

/** Parses raw CLI arguments without touching the filesystem. */
export function parsePluginArgs(argv: readonly string[]): ParsedPluginArgs {
  const flags = new Set(argv.filter((arg) => arg.startsWith("-")));
  const positional = argv.filter((arg) => !arg.startsWith("-"));

  return {
    name: positional[0],
    targetDir: positional[1],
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

/** Scaffolds a ZayJS infrastructure plugin package on disk. */
export async function createPlugin(options: CreatePluginOptions): Promise<CreatePluginResult> {
  const slug = toSlug(options.name) || "custom";
  const targetDir = resolve(options.targetDir ?? slug);

  if (!options.force && (await isDirectoryNonEmpty(targetDir))) {
    throw new NonEmptyTargetDirectoryError(targetDir);
  }

  const files = renderPluginFiles({
    packageName: options.name,
    slug,
    camelName: toCamel(slug) || "custom",
  });

  for (const [relativePath, content] of Object.entries(files)) {
    const absolutePath = join(targetDir, relativePath);
    await mkdir(dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, content, "utf8");
  }

  return { targetDir, files: Object.keys(files).sort() };
}
