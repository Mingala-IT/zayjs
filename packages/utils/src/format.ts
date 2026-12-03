export function formatDateTime(
  iso: string | null | undefined,
  locale?: string,
): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getErrorMessage(
  error: unknown,
  fallback = "Unexpected error",
): string {
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
