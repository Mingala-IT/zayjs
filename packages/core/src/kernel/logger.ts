/**
 * Pluggable structured logger contract for `@zay/core` lifecycle, loaders, and
 * background runners. Defaults to standard `console` output when omitted.
 */
export interface ZayLogger {
  info(message: string, context?: unknown): void;
  warn(message: string, context?: unknown): void;
  error(message: string, context?: unknown): void;
}

export const defaultLogger: ZayLogger = {
  info(message: string, context?: unknown): void {
    if (context !== undefined) {
      console.info(message, context);
    } else {
      console.info(message);
    }
  },
  warn(message: string, context?: unknown): void {
    if (context !== undefined) {
      console.warn(message, context);
    } else {
      console.warn(message);
    }
  },
  error(message: string, context?: unknown): void {
    if (context !== undefined) {
      console.error(message, context);
    } else {
      console.error(message);
    }
  },
};
