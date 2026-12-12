import {
  createModule,
  InvalidModuleArgumentsError,
  NonEmptyTargetDirectoryError,
  parseModuleArgs,
} from "./runner.js";

const USAGE = [
  "Usage: create-zay-module <module-name> [target-directory] [--public|--private] [--force]",
  "Example (private local): npx create-zay-module restaurant ./src/modules/restaurant",
  "Example (public package): npx create-zay-module @acme/zay-module-loyalty --public",
  "Example (overwrite): npx create-zay-module restaurant --force",
].join("\n");

async function main(argv: readonly string[]): Promise<number> {
  try {
    const args = parseModuleArgs(argv);

    if (!args.name || args.help) {
      console.log(USAGE);
      return args.name ? 0 : 1;
    }

    const result = await createModule({
      name: args.name,
      targetDir: args.targetDir,
      distribution: args.distribution,
      force: args.force,
    });

    console.log(
      `Created ZayJS ${result.distribution} module "${args.name}" at ${result.targetDir}`,
    );
    console.log("Next steps:");
    console.log(`  cd ${result.targetDir}`);
    console.log("  pnpm install && pnpm test && pnpm build");
    return 0;
  } catch (error) {
    if (error instanceof InvalidModuleArgumentsError) {
      console.error(`[create-zay-module] ${error.message}\n\n${USAGE}`);
      return 1;
    }
    if (error instanceof NonEmptyTargetDirectoryError) {
      console.error(`[create-zay-module] ${error.message}`);
      return 1;
    }
    console.error("[create-zay-module] Failed:", error);
    return 1;
  }
}

main(process.argv.slice(2))
  .then((exitCode) => {
    process.exit(exitCode);
  })
  .catch((error: unknown) => {
    console.error("[create-zay-module] Failed:", error);
    process.exit(1);
  });
