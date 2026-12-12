import { describe, expect, it } from "vitest";
import {
  createPriceListSchema,
  createProductSchema,
  defineConfig,
  definePlugin,
  moduleManifestSchema,
  priceInputSchema,
  replaceVariantPricesSchema,
  ZAY_ERROR_CODES,
} from "../src/index.js";

describe("@zay/types error codes", () => {
  it("exposes canonical HTTP, domain, and idempotency error codes", () => {
    expect(ZAY_ERROR_CODES.VALIDATION_ERROR).toBe("VALIDATION_ERROR");
    expect(ZAY_ERROR_CODES.IDEMPOTENCY_CONFLICT).toBe("IDEMPOTENCY_CONFLICT");
    expect(ZAY_ERROR_CODES.IDEMPOTENCY_KEY_MISMATCH).toBe("IDEMPOTENCY_KEY_MISMATCH");
    expect(ZAY_ERROR_CODES.IDEMPOTENCY_IN_PROGRESS).toBe("IDEMPOTENCY_IN_PROGRESS");
    expect(ZAY_ERROR_CODES.INTERNAL_SERVER_ERROR).toBe("INTERNAL_SERVER_ERROR");
  });
});

describe("@zay/types currency price validation", () => {
  it("normalizes currency codes to lowercase and accepts non-negative integer minor units", () => {
    for (const amount of [0, 1000, 2999, 45000]) {
      const parsed = priceInputSchema.parse({ currencyCode: "USD", amount });
      expect(parsed.currencyCode).toBe("usd");
      expect(parsed.amount).toBe(amount);
    }
    expect(priceInputSchema.safeParse({ currencyCode: "mmk", amount: 45000 }).success).toBe(true);
    expect(priceInputSchema.safeParse({ currencyCode: "sgd", amount: 3500 }).success).toBe(true);
  });

  it("rejects non-integer, negative, or invalid-length currency price inputs", () => {
    expect(priceInputSchema.safeParse({ currencyCode: "usd", amount: 10.5 }).success).toBe(false);
    expect(priceInputSchema.safeParse({ currencyCode: "usd", amount: -10 }).success).toBe(false);
    expect(priceInputSchema.safeParse({ currencyCode: "us", amount: 1000 }).success).toBe(false);
  });

  it("validates replaceVariantPricesSchema and createPriceListSchema", () => {
    expect(
      replaceVariantPricesSchema.safeParse({
        prices: [
          { currencyCode: "usd", amount: 2999 },
          { currencyCode: "mmk", amount: 45000 },
        ],
      }).success,
    ).toBe(true);

    expect(
      createPriceListSchema.safeParse({
        title: "Holiday Sale",
        prices: [{ priceSetId: "pset_1", currencyCode: "usd", amount: 1999 }],
      }).success,
    ).toBe(true);
  });
});

describe("@zay/types module, plugin, and product contracts", () => {
  it("validates a well-formed module manifest and rejects invalid table prefixes", () => {
    const valid = moduleManifestSchema.safeParse({
      name: "loyalty",
      version: "0.1.0",
      distribution: "private",
      compatibility: { core: ">=0.1.0 <1.0.0", sdk: "^0.1.0" },
      tablePrefix: "mod_loyalty_",
    });
    expect(valid.success).toBe(true);

    const invalidPrefix = moduleManifestSchema.safeParse({
      name: "loyalty",
      version: "0.1.0",
      distribution: "private",
      compatibility: { core: ">=0.1.0 <1.0.0", sdk: "^0.1.0" },
      tablePrefix: "loyalty",
    });
    expect(invalidPrefix.success).toBe(false);
  });

  it("returns identity objects from definePlugin and defineConfig", () => {
    const plugin = definePlugin({
      name: "@acme/storage-s3",
      version: "0.1.0",
      setup() {},
    });
    expect(plugin.name).toBe("@acme/storage-s3");

    const cfg = defineConfig({ modules: [{ resolve: "./src/modules/loyalty" }] });
    expect(cfg.modules).toHaveLength(1);

    expect(() =>
      definePlugin({
        name: "   ",
        version: "0.1.0",
        setup() {},
      }),
    ).toThrow();
    expect(() =>
      definePlugin({
        name: "@acme/storage-s3",
        version: "   ",
        setup() {},
      }),
    ).toThrow();
  });

  it("defaults product status to draft in createProductSchema", () => {
    const parsed = createProductSchema.parse({ title: "Essential Tee" });
    expect(parsed.status).toBe("draft");
  });
});
