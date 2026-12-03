/**
 * Unicode-safe handle validation pattern allowing lowercase letters (including
 * non-Latin scripts such as Myanmar, Thai, Japanese, Cyrillic, accented Latin),
 * combining marks attached to letters, and digits separated by single hyphens.
 */
export const HANDLE_PATTERN =
  /^[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:-[\p{L}\p{N}][\p{L}\p{M}\p{N}]*)*$/u;

export function isValidHandle(value: string): boolean {
  return HANDLE_PATTERN.test(value);
}

/**
 * Generates a URL-safe, Unicode-preserving kebab-case handle from arbitrary titles.
 * Preserves Unicode letters, combining marks (essential for scripts like Myanmar),
 * and digits while collapsing punctuation/whitespace into single hyphens.
 */
export function slugifyHandle(title: string, fallbackPrefix = "item"): string {
  const normalized = title.trim().normalize("NFKC").toLowerCase();
  const segments = normalized
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .split("-")
    .map((segment) => segment.replace(/^[\p{M}]+/u, ""))
    .filter((segment) => segment.length > 0 && /^[\p{L}\p{N}]/u.test(segment));

  if (segments.length === 0) {
    return `${fallbackPrefix}-${Date.now()}`;
  }

  return segments.join("-");
}
