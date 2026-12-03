import type { Context } from "hono";
import { ZodError, type ZodType, type ZodTypeDef } from "zod";
import { InsufficientInventoryError } from "@zay/db";
import { WorkflowExecutionError, type PaginationParams } from "@zay/types";

export type ZayHttpStatus =
  | 400
  | 401
  | 403
  | 404
  | 409
  | 410
  | 413
  | 422
  | 429
  | 500
  | 503;

export class ZayHttpError extends Error {
  constructor(
    public readonly status: ZayHttpStatus,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ZayHttpError";
  }
}

export async function parseJsonBody<T = Record<string, unknown>>(
  c: Context,
  schema?: ZodType<T, ZodTypeDef, unknown>,
  options?: { allowEmpty?: boolean },
): Promise<T> {
  let raw: unknown;
  try {
    const text = await c.req.text();
    if (!text.trim()) {
      if (options?.allowEmpty) {
        raw = {};
      } else {
        throw new ZayHttpError(400, "INVALID_JSON", "Request body is empty");
      }
    } else {
      raw = JSON.parse(text);
    }
  } catch (err) {
    if (err instanceof ZayHttpError) throw err;
    throw new ZayHttpError(400, "INVALID_JSON", "Malformed JSON request body");
  }
  return schema ? schema.parse(raw) : (raw as T);
}

export function parsePagination(c: Context): PaginationParams {
  const q = c.req.query("q")?.trim() || undefined;
  const status = c.req.query("status")?.trim() || undefined;
  const rawLimit = Number(c.req.query("limit") ?? "20");
  const rawOffset = Number(c.req.query("offset") ?? "0");
  const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, rawLimit)) : 20;
  const offset = Number.isFinite(rawOffset) ? Math.max(0, rawOffset) : 0;
  return { q, status, limit, offset };
}

export function applyPagination<T>(
  items: T[],
  params: PaginationParams,
  extractSearchText?: (item: T) => string,
): { items: T[]; count: number; limit: number; offset: number } {
  let filtered = items;
  if (params.q && extractSearchText) {
    const needle = params.q.toLowerCase();
    filtered = filtered.filter((item) =>
      extractSearchText(item).toLowerCase().includes(needle),
    );
  }
  const count = filtered.length;
  const page = filtered.slice(params.offset, params.offset + params.limit);
  return {
    items: page,
    count,
    limit: params.limit,
    offset: params.offset,
  };
}

function getRequestId(c: Context): string | undefined {
  try {
    const val = (c as { get: (k: string) => unknown }).get("requestId");
    return typeof val === "string" ? val : undefined;
  } catch {
    return undefined;
  }
}

export function handleKernelError(err: Error, c: Context): Response {
  const requestId = getRequestId(c);
  const envelope = requestId ? { requestId } : {};

  if (err instanceof ZayHttpError) {
    return c.json(
      { error: err.code, message: err.message, details: err.details, ...envelope },
      err.status,
    );
  }
  if (err instanceof ZodError) {
    return c.json(
      {
        error: "VALIDATION_ERROR",
        message: "Request validation failed",
        issues: err.issues,
        ...envelope,
      },
      400,
    );
  }
  if (err instanceof InsufficientInventoryError) {
    return c.json(
      {
        error: "INSUFFICIENT_INVENTORY",
        message: err.message,
        available: err.available,
        requested: err.requested,
        ...envelope,
      },
      409,
    );
  }
  if (err instanceof WorkflowExecutionError) {
    if (err.causeError instanceof ZodError) {
      return c.json(
        {
          error: "VALIDATION_ERROR",
          message: "Workflow input validation failed",
          issues: err.causeError.issues,
          ...envelope,
        },
        400,
      );
    }
    if (err.causeError instanceof InsufficientInventoryError) {
      return c.json(
        {
          error: "INSUFFICIENT_INVENTORY",
          message: err.causeError.message,
          compensations: err.compensations,
          ...envelope,
        },
        409,
      );
    }
    return c.json(
      {
        error: "WORKFLOW_ERROR",
        message: err.message,
        failedStep: err.failedStep,
        compensations: err.compensations,
        ...envelope,
      },
      400,
    );
  }

  console.error("[zay:http] Unhandled error:", { requestId, err });
  return c.json(
    {
      error: "INTERNAL_ERROR",
      message: err.message || "Unexpected server error",
      ...envelope,
    },
    500,
  );
}
