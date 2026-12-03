import { formatCurrencyAmount } from "@zay/utils";

export { getErrorMessage } from "@zay/utils";

export function formatStorePrice(
  amount: number | null | undefined,
  currencyCode = "usd",
): string {
  return formatCurrencyAmount(amount, currencyCode);
}
