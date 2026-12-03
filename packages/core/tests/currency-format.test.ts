import { describe, expect, it } from "vitest";
import {
  formatCurrencyAmount,
  formatOrderNumber,
  getCurrencyDecimals,
  toMajorAmount,
} from "@zay/types";

describe("Multi-currency Intl formatter", () => {
  it("formats standard 2-decimal, zero-decimal, and 3-decimal ISO currencies cleanly", () => {
    expect(formatCurrencyAmount(3500, "usd")).toBe("$35.00");
    expect(formatCurrencyAmount(1200050, "usd")).toBe("$12,000.50");
    expect(formatCurrencyAmount(-500, "usd")).toBe("-$5.00");

    expect(formatCurrencyAmount(45000, "mmk")).toBe("45,000 MMK");
    expect(formatCurrencyAmount(-2500, "mmk")).toBe("-2,500 MMK");

    expect(formatCurrencyAmount(120000, "thb")).toBe("฿1,200.00");
    expect(formatCurrencyAmount(5000, "eur")).toBe("€50.00");
    expect(formatCurrencyAmount(1500, "jpy")).toBe("¥1,500");
    expect(formatCurrencyAmount(12500, "kwd")).toContain("12.500");
  });

  it("handles null, undefined, NaN, and unknown custom codes safely", () => {
    expect(formatCurrencyAmount(null, "usd")).toBe("—");
    expect(formatCurrencyAmount(undefined, "mmk")).toBe("—");
    expect(formatCurrencyAmount(Number.NaN, "usd")).toBe("—");
    expect(formatCurrencyAmount(1000, "ZAYCOIN")).toBe("10.00 ZAYCOIN");

    expect(getCurrencyDecimals("mmk")).toBe(0);
    expect(getCurrencyDecimals("jpy")).toBe(0);
    expect(getCurrencyDecimals("usd")).toBe(2);
    expect(getCurrencyDecimals("kwd")).toBe(3);
    expect(toMajorAmount(12500, "kwd")).toBe(12.5);
  });

  it("formats order numbers with 4-digit zero padding", () => {
    expect(formatOrderNumber(1)).toBe("#0001");
    expect(formatOrderNumber(5)).toBe("#0005");
    expect(formatOrderNumber(42)).toBe("#0042");
    expect(formatOrderNumber(9999)).toBe("#9999");
    expect(formatOrderNumber(12345)).toBe("#12345");
    expect(formatOrderNumber(5, 6)).toBe("#000005");
  });
});
