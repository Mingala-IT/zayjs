import { runModuleCli } from "./runner.js";

runModuleCli(process.argv.slice(2))
  .then((exitCode) => {
    process.exit(exitCode);
  })
  .catch((error: unknown) => {
    console.error("[create-zay-module] Failed:", error);
    process.exit(1);
  });
