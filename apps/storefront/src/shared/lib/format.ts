import { formatCurrencyAmount } from "@zay/types";

export function formatStorePrice(
  amount: number | null | undefined,
  currencyCode = "usd",
): string {
  return formatCurrencyAmount(amount, currencyCode);
}

export function getStoreErrorMessage(
  error: unknown,
  fallback = "Something went wrong",
): string {
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
