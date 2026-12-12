import { isInternalErrorMessage } from "@zay/utils";
import { ZodError } from "zod";
import type {
  ApiErrorBody,
  ApiPaginationMetadata,
  HttpErrorStatus,
  ListMetadataInput,
  RespondErrorInput,
  ResponseContextLike,
} from "./response.types.js";

const VALID_ERROR_STATUSES = new Set<number>([
  400, 401, 403, 404, 409, 410, 413, 422, 429, 500, 502, 503,
]);

function toHttpErrorStatus(value: unknown, fallback: HttpErrorStatus = 500): HttpErrorStatus {
  if (typeof value === "number" && VALID_ERROR_STATUSES.has(value)) {
    return value as HttpErrorStatus;
  }
  return fallback;
}

/**
 * Extracts `requestId` attached by `createRequestContextMiddleware` on the Hono context.
 */
export function extractRequestId(c: ResponseContextLike): string | undefined {
  if (typeof c.get !== "function") return undefined;
  try {
    const value = (c.get as (key: string) => unknown)("requestId");
    return typeof value === "string" && value.length > 0 ? value : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Normalizes pagination metadata (`count`, `limit`, `offset`) for list envelopes.
 */
export function buildPaginationMetadata(
  itemCount: number,
  input?: ListMetadataInput,
): ApiPaginationMetadata {
  const count =
    typeof input?.count === "number" && Number.isFinite(input.count) && input.count >= 0
      ? Math.floor(input.count)
      : itemCount;
  const limit =
    typeof input?.limit === "number" && Number.isFinite(input.limit) && input.limit > 0
      ? Math.floor(input.limit)
      : Math.max(itemCount, 20);
  const offset =
    typeof input?.offset === "number" && Number.isFinite(input.offset) && input.offset >= 0
      ? Math.floor(input.offset)
      : 0;
  return { count, limit, offset };
}

function isRespondErrorInput(value: unknown): value is RespondErrorInput {
  return (
    typeof value === "object" &&
    value !== null &&
    !(value instanceof Error) &&
    "code" in value &&
    "message" in value &&
    typeof (value as { code?: unknown }).code === "string" &&
    typeof (value as { message?: unknown }).message === "string"
  );
}

/**
 * Normalizes a structured error input, `ZodError`, `ZayHttpError`-like error, or
 * unknown thrown exception into a safe `{ status, body }` tuple without exposing
 * SQL errors, stack traces, or internal paths.
 */
export function normalizeErrorResponse(
  error: RespondErrorInput | unknown,
  requestId?: string,
  statusOverride?: HttpErrorStatus,
): { status: HttpErrorStatus; body: ApiErrorBody } {
  const withRequestId = (body: ApiErrorBody): ApiErrorBody =>
    requestId ? { ...body, request_id: requestId } : body;

  if (isRespondErrorInput(error)) {
    const status = statusOverride ?? toHttpErrorStatus(error.status, 400);
    const safeMessage =
      status >= 500 || isInternalErrorMessage(error.message)
        ? "An unexpected error occurred."
        : error.message;
    return {
      status,
      body: withRequestId({
        code: error.code,
        message: safeMessage,
        details: status >= 500 ? null : (error.details ?? null),
      }),
    };
  }

  if (error instanceof ZodError) {
    return {
      status: statusOverride ?? 400,
      body: withRequestId({
        code: "VALIDATION_ERROR",
        message: "Request validation failed.",
        details: error.issues,
      }),
    };
  }

  if (error instanceof Error) {
    const structured = error as Error & {
      status?: unknown;
      code?: unknown;
      details?: unknown;
    };
    const status = statusOverride ?? toHttpErrorStatus(structured.status, 500);
    let code: string;
    if (typeof structured.code === "string" && structured.code.length > 0) {
      code = structured.code;
    } else if (status >= 500) {
      code = "INTERNAL_ERROR";
    } else {
      code = "REQUEST_ERROR";
    }
    const safeMessage =
      status >= 500 || !error.message || isInternalErrorMessage(error.message)
        ? "An unexpected error occurred."
        : error.message;

    return {
      status,
      body: withRequestId({
        code,
        message: safeMessage,
        details: status >= 500 ? null : (structured.details ?? null),
      }),
    };
  }

  return {
    status: statusOverride ?? 500,
    body: withRequestId({
      code: "INTERNAL_ERROR",
      message: "An unexpected error occurred.",
      details: null,
    }),
  };
}
