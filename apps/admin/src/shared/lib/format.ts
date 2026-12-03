import { formatCurrencyAmount } from "@zay/types";

export function formatMinorAmount(
  amount: number | null | undefined,
  currencyCode = "usd",
): string {
  return formatCurrencyAmount(amount, currencyCode);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getErrorMessage(error: unknown, fallback = "Unexpected error"): string {
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
