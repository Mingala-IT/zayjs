import { eq, lt } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { IdempotencyRecordDTO, IdempotencyStatus } from "@zay/types";
import { idempotencyKeys } from "../schemas/platform.js";

export interface AcquireIdempotencyInput {
  key: string;
  method: string;
  path: string;
  requestHash: string;
  ttlMs?: number;
}

export type AcquireIdempotencyResult =
  | { state: "acquired" }
  | { state: "replay"; record: IdempotencyRecordDTO }
  | { state: "in_progress"; record: IdempotencyRecordDTO }
  | { state: "mismatch"; record: IdempotencyRecordDTO };

export interface IdempotencyRepository {
  acquire(input: AcquireIdempotencyInput): Promise<AcquireIdempotencyResult>;
  complete(key: string, responseStatus: number, responseBody: unknown): Promise<void>;
  release(key: string): Promise<void>;
}

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;

export class InMemoryIdempotencyRepository implements IdempotencyRepository {
  private readonly records = new Map<string, IdempotencyRecordDTO>();

  async acquire(input: AcquireIdempotencyInput): Promise<AcquireIdempotencyResult> {
    const now = Date.now();
    const existing = this.records.get(input.key);
    if (existing && new Date(existing.expiresAt).getTime() > now) {
      if (
        existing.requestHash !== input.requestHash ||
        existing.method !== input.method ||
        existing.path !== input.path
      ) {
        return { state: "mismatch", record: existing };
      }
      if (existing.status === "completed") {
        return { state: "replay", record: existing };
      }
      return { state: "in_progress", record: existing };
    }

    const createdAt = new Date(now).toISOString();
    const expiresAt = new Date(now + (input.ttlMs ?? DEFAULT_TTL_MS)).toISOString();
    this.records.set(input.key, {
      key: input.key,
      method: input.method,
      path: input.path,
      requestHash: input.requestHash,
      status: "in_progress",
      responseStatus: null,
      responseBody: null,
      createdAt,
      expiresAt,
    });
    return { state: "acquired" };
  }

  async complete(
    key: string,
    responseStatus: number,
    responseBody: unknown,
  ): Promise<void> {
    const existing = this.records.get(key);
    if (!existing) return;
    existing.status = "completed";
    existing.responseStatus = responseStatus;
    existing.responseBody = responseBody;
  }

  async release(key: string): Promise<void> {
    this.records.delete(key);
  }
}

export class PostgresIdempotencyRepository implements IdempotencyRepository {
  constructor(private readonly db: NodePgDatabase<Record<string, unknown>>) {}

  private toDTO(row: typeof idempotencyKeys.$inferSelect): IdempotencyRecordDTO {
    return {
      key: row.key,
      method: row.method,
      path: row.path,
      requestHash: row.requestHash,
      status: row.status as IdempotencyStatus,
      responseStatus: row.responseStatus ?? null,
      responseBody: row.responseBody ?? null,
      createdAt: row.createdAt.toISOString(),
      expiresAt: row.expiresAt.toISOString(),
    };
  }

  async acquire(input: AcquireIdempotencyInput): Promise<AcquireIdempotencyResult> {
    const now = new Date();
    // Clean expired lock if present
    await this.db
      .delete(idempotencyKeys)
      .where(lt(idempotencyKeys.expiresAt, now));

    const expiresAt = new Date(now.getTime() + (input.ttlMs ?? DEFAULT_TTL_MS));
    const inserted = await this.db
      .insert(idempotencyKeys)
      .values({
        key: input.key,
        method: input.method,
        path: input.path,
        requestHash: input.requestHash,
        status: "in_progress",
        expiresAt,
      })
      .onConflictDoNothing()
      .returning();

    if (inserted.length > 0) {
      return { state: "acquired" };
    }

    const rows = await this.db
      .select()
      .from(idempotencyKeys)
      .where(eq(idempotencyKeys.key, input.key))
      .limit(1);

    const existing = rows[0] ? this.toDTO(rows[0]) : null;
    if (!existing) {
      return { state: "acquired" };
    }

    if (
      existing.requestHash !== input.requestHash ||
      existing.method !== input.method ||
      existing.path !== input.path
    ) {
      return { state: "mismatch", record: existing };
    }
    if (existing.status === "completed") {
      return { state: "replay", record: existing };
    }
    return { state: "in_progress", record: existing };
  }

  async complete(
    key: string,
    responseStatus: number,
    responseBody: unknown,
  ): Promise<void> {
    await this.db
      .update(idempotencyKeys)
      .set({
        status: "completed",
        responseStatus,
        responseBody,
      })
      .where(eq(idempotencyKeys.key, key));
  }

  async release(key: string): Promise<void> {
    await this.db.delete(idempotencyKeys).where(eq(idempotencyKeys.key, key));
  }
}
