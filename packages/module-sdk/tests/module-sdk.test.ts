import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  defineModule,
  deriveModuleTablePrefix,
  validateModuleConfig,
  validateModuleManifest,
} from "../src/index.js";

describe("@zay/module-sdk", () => {
  it("derives deterministic table prefixes for local and scoped package modules", () => {
    expect(deriveModuleTablePrefix("restaurant")).toBe("mod_restaurant_");
    expect(deriveModuleTablePrefix("@acme/zay-module-loyalty")).toBe(
      "mod_acme_zay_module_loyalty_",
    );
  });

  it("validates manifest and defaults distribution to private", () => {
    const mod = defineModule({
      manifest: {
        name: "booking",
        version: "1.0.0",
        description: "Appointment booking module",
      },
    });
    expect(mod.manifest.distribution).toBe("private");
    expect(mod.manifest.tablePrefix).toBe("mod_booking_");
  });

  it("rejects invalid manifest names", () => {
    expect(() =>
      validateModuleManifest({
        name: "Invalid Module Name!",
        version: "1.0.0",
      }),
    ).toThrow();
  });

  it("validates module config against Zod schema with actionable errors", () => {
    const schema = z.object({
      maxPartySize: z.number().int().positive().default(12),
    });
    expect(validateModuleConfig(schema, {}, "restaurant")).toEqual({ maxPartySize: 12 });
    expect(() => validateModuleConfig(schema, { maxPartySize: -3 }, "restaurant")).toThrow(
      /restaurant.*maxPartySize/,
    );
  });
});
