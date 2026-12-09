/**
 * Zero-decimal currencies stored in whole units (divisor = 1).
 * Includes MMK per Myanmar e-commerce convention alongside ISO-4217 zero-decimal currencies.
 */
export const ZERO_DECIMAL_CURRENCIES: ReadonlySet<string> = new Set([
  "BIF",
  "CLP",
  "DJF",
  "GNF",
  "IDR",
  "JPY",
  "KMF",
  "KRW",
  "MGA",
  "MMK",
  "PYG",
  "RWF",
  "UGX",
  "VND",
  "VUV",
  "XAF",
  "XOF",
  "XPF",
]);

/**
 * Three-decimal currencies stored in 1/1000 minor units (divisor = 1000).
 */
export const THREE_DECIMAL_CURRENCIES: ReadonlySet<string> = new Set([
  "BHD",
  "JOD",
  "KWD",
  "OMR",
  "TND",
]);

export function getCurrencyDecimals(currencyCode: string): number {
  const upper = currencyCode.trim().toUpperCase();
  if (ZERO_DECIMAL_CURRENCIES.has(upper)) return 0;
  if (THREE_DECIMAL_CURRENCIES.has(upper)) return 3;
  return 2;
}

export function toMajorAmount(minorAmount: number, currencyCode: string): number {
  const decimals = getCurrencyDecimals(currencyCode);
  return minorAmount / 10 ** decimals;
}

export function toMinorAmount(majorAmount: number, currencyCode: string): number {
  const decimals = getCurrencyDecimals(currencyCode);
  return Math.round(majorAmount * 10 ** decimals);
}

const MAX_FORMATTER_CACHE_SIZE = 128;
const formatterCache = new Map<string, Intl.NumberFormat>();

function getCachedCurrencyFormatter(
  currencyCode: string,
  decimals: number,
  locale: string,
): Intl.NumberFormat | null {
  const key = `${locale}:${currencyCode}:${decimals}`;
  const cached = formatterCache.get(key);
  if (cached) return cached;

  try {
    const fmt = new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currencyCode,
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    if (formatterCache.size >= MAX_FORMATTER_CACHE_SIZE) {
      const oldestKey = formatterCache.keys().next().value;
      if (oldestKey !== undefined) {
        formatterCache.delete(oldestKey);
      }
    }
    formatterCache.set(key, fmt);
    return fmt;
  } catch {
    return null;
  }
}

export interface FormatCurrencyOptions {
  locale?: string;
}

/**
 * Formats a minor-unit commerce amount for any ISO-4217 currency using `Intl.NumberFormat`.
 * Safely handles null/undefined/NaN, zero-decimal (MMK, JPY, KRW, VND), 3-decimal (KWD, BHD),
 * negative values, thousands separators, and unknown custom currency codes.
 */
export function formatCurrencyAmount(
  amount: number | null | undefined,
  currencyCode = "usd",
  options: FormatCurrencyOptions = {},
): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return "—";
  }

  const upper = (currencyCode || "usd").trim().toUpperCase();
  const locale = options.locale ?? "en-US";
  const decimals = getCurrencyDecimals(upper);
  const major = amount / 10 ** decimals;

  // Keep familiar Myanmar e-commerce formatting ("45,000 MMK", "-5,000 MMK")
  if (upper === "MMK") {
    const formatted = new Intl.NumberFormat(locale, {
      maximumFractionDigits: 0,
      minimumFractionDigits: 0,
    }).format(major);
    return `${formatted} MMK`;
  }

  const formatter = getCachedCurrencyFormatter(upper, decimals, locale);
  if (formatter) {
    return formatter.format(major);
  }

  // Fallback for non-ISO custom currency codes
  const fallbackNumber = new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(major);
  return `${fallbackNumber} ${upper}`;
}
