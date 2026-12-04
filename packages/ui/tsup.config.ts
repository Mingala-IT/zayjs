import { defineConfig } from "tsup";

export default defineConfig({
  entry: [
    "src/index.ts",
    "src/primitives/index.ts",
    "src/overlays/index.ts",
    "src/forms/index.ts",
    "src/data-display/index.ts",
    "src/layout/index.ts",
    "src/feedback/index.ts",
    "src/commerce/index.ts",
  ],
  format: ["esm"],
  dts: true,
  clean: true,
  sourcemap: true,
  external: ["react", "react-dom"],
  banner: {
    js: '"use client";',
  },
});
