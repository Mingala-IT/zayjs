import {
  formatCurrencyAmount,
  getErrorMessage,
} from "@zay/utils";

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
  return getErrorMessage(error, fallback);
}
