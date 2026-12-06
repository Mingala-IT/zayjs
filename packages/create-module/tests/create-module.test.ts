import { describe, expect, it } from "vitest";
import { renderModuleFiles } from "../src/templates.js";

describe("create-zay-module", () => {
  it("renders a complete private custom business module", () => {
    const files = renderModuleFiles({
      packageName: "restaurant",
      slug: "restaurant",
      snake: "restaurant",
      pascalName: "Restaurant",
      camelName: "restaurant",
      distribution: "private",
    });

    expect(Object.keys(files)).toContain("src/index.ts");
    expect(Object.keys(files)).toContain("src/schema.ts");
    expect(Object.keys(files)).toContain("src/service.ts");
    expect(Object.keys(files)).toContain("src/routes.ts");
    expect(Object.keys(files)).toContain("src/admin.tsx");
    expect(Object.keys(files)).toContain("tests/restaurant.test.ts");
    expect(files["src/index.ts"]).toContain('distribution: "private"');
    expect(files["src/index.ts"]).toContain("defineModule");
  });

  it("renders a public publishable module package when distribution is public", () => {
    const files = renderModuleFiles({
      packageName: "@acme/zay-module-loyalty",
      slug: "loyalty",
      snake: "loyalty",
      pascalName: "Loyalty",
      camelName: "loyalty",
      distribution: "public",
    });

    const pkg = JSON.parse(files["package.json"]);
    expect(pkg.private).toBe(false);
    expect(pkg.name).toBe("@acme/zay-module-loyalty");
    expect(files["src/index.ts"]).toContain('distribution: "public"');
  });
});
