import { spawnSync } from "node:child_process";

const result = spawnSync("pnpm", ["--filter", "@zay/db", "db:migrate"], {
  stdio: "inherit",
});

if (result.error) {
  console.error("[zay:db:migrate] Failed to start pnpm:", result.error.message);
  process.exit(1);
}

process.exitCode = result.status ?? 1;
