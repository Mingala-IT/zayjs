import { runPluginCli } from "./runner.js";

runPluginCli(process.argv.slice(2))
  .then((exitCode) => {
    process.exit(exitCode);
  })
  .catch((error: unknown) => {
    console.error("[create-zay-plugin] Failed:", error);
    process.exit(1);
  });
