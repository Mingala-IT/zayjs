import { describe, expect, it } from "vitest";
import { renderPluginFiles } from "../src/templates.js";

describe("create-zay-plugin templates", () => {
  it("renders all required plugin files with valid JSON manifests", () => {
    const files = renderPluginFiles({
      packageName: "@acme/zay-plugin-loyalty",
      slug: "loyalty",
      camelName: "loyalty",
    });

    expect(Object.keys(files).sort()).toEqual([
      "AGENTS.md",
      "package.json",
      "src/admin.tsx",
      "src/index.ts",
      "tsconfig.json",
      "tsup.config.ts",
    ]);

    const pkg = JSON.parse(files["package.json"]);
    expect(pkg.name).toBe("@acme/zay-plugin-loyalty");
    expect(pkg.exports["."].import).toBe("./dist/index.js");
    expect(pkg.exports["./admin"].import).toBe("./dist/admin.js");
    expect(pkg.peerDependencies["@zay/types"]).toBeDefined();
    expect(pkg.peerDependencies["@zay/module-sdk"]).toBeDefined();
    expect(pkg.peerDependencies["@zay/core"]).toBeUndefined();
    expect(pkg.peerDependencies["@zay/db"]).toBeUndefined();

    const tsconfig = JSON.parse(files["tsconfig.json"]);
    expect(tsconfig.compilerOptions.strict).toBe(true);
    expect(tsconfig.include).toEqual(["src"]);
  });

  it("embeds RBAC permission keys, routes, and admin widgets using slug and camelName", () => {
    const files = renderPluginFiles({
      packageName: "zay-plugin-gift-card",
      slug: "gift-card",
      camelName: "giftCard",
    });

    expect(files["src/index.ts"]).toContain("export function giftCardPlugin");
    expect(files["src/index.ts"]).toContain('key: "gift-card:read"');
    expect(files["src/index.ts"]).toContain('ctx.mountStoreRouter("/gift-card", storeRouter)');
    expect(files["src/index.ts"]).toContain('requireModulePermission(ctx.rbac, "gift-card:read")');
    expect(files["src/admin.tsx"]).toContain('id: "gift-card-order-widget"');
    expect(files["src/admin.tsx"]).toContain('requiredPermission: "gift-card:read"');
    expect(files["AGENTS.md"]).toContain("zay-plugin-gift-card Plugin Guide");
  });
});
