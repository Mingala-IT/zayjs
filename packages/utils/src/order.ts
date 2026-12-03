/**
 * Formats an integer order or draft `displayId` with zero-padding (default 4 digits).
 * Examples: 5 -> "#0005", 42 -> "#0042", 12345 -> "#12345".
 */
export function formatOrderNumber(displayId: number, padLength = 4): string {
  const safe = Number.isFinite(displayId) ? Math.max(0, Math.trunc(displayId)) : 0;
  return `#${String(safe).padStart(padLength, "0")}`;
}
