import {
  createPlugin,
  InvalidPluginArgumentsError,
  NonEmptyTargetDirectoryError,
  parsePluginArgs,
} from "./runner.js";

const USAGE = [
  "Usage: create-zay-plugin <plugin-name> [target-directory] [--force]",
  "Example: npx create-zay-plugin zay-plugin-loyalty",
  "Example (overwrite): npx create-zay-plugin zay-plugin-loyalty --force",
].join("\n");

async function main(argv: readonly string[]): Promise<number> {
  try {
    const args = parsePluginArgs(argv);

    if (!args.name || args.help) {
      console.log(USAGE);
      return args.name ? 0 : 1;
    }

    const result = await createPlugin({
      name: args.name,
      targetDir: args.targetDir,
      force: args.force,
    });

    console.log(`Created Zay plugin "${args.name}" at ${result.targetDir}`);
    console.log("Next steps:");
    console.log(`  cd ${result.targetDir}`);
    console.log("  pnpm install && pnpm build");
    return 0;
  } catch (error) {
    if (error instanceof InvalidPluginArgumentsError) {
      console.error(`[create-zay-plugin] ${error.message}\n\n${USAGE}`);
      return 1;
    }
    if (error instanceof NonEmptyTargetDirectoryError) {
      console.error(`[create-zay-plugin] ${error.message}`);
      return 1;
    }
    console.error("[create-zay-plugin] Failed:", error);
    return 1;
  }
}

main(process.argv.slice(2))
  .then((exitCode) => {
    process.exit(exitCode);
  })
  .catch((error: unknown) => {
    console.error("[create-zay-plugin] Failed:", error);
    process.exit(1);
  });
