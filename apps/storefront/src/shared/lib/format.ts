import { STOREFRONT_DEFAULTS } from "@zay/config/client";
import { formatCurrencyAmount } from "@zay/utils";

export { getErrorMessage } from "@zay/utils";

export function formatStorePrice(
  amount: number | null | undefined,
  currencyCode: string = STOREFRONT_DEFAULTS.currencyCode,
): string {
  return formatCurrencyAmount(amount, currencyCode);
}
