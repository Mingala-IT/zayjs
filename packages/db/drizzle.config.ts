import { loadEnv } from "@zay/config";
import { defineConfig } from "drizzle-kit";

const env = loadEnv();

export default defineConfig({
  schema: "./src/schemas/index.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: env.databaseUrl,
  },
});
