import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts", "src/internal.ts"],
  format: ["esm"],
  dts: true,
  clean: false,
  sourcemap: true,
  external: ["hono", "pg", "drizzle-orm", "better-auth", "better-auth/adapters/drizzle"],
});
