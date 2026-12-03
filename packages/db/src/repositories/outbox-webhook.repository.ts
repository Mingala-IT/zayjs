import { randomBytes } from "node:crypto";
import { and, desc, eq, lte, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type {
  CreateWebhookInput,
  OutboxEventDTO,
  OutboxStatus,
  UpdateWebhookInput,
  WebhookEndpointDTO,
} from "@zay/types";
import { generateEntityId } from "../id.js";
import { eventOutbox, webhookEndpoints } from "../schemas/platform.js";

function generateWebhookSecret(): { secret: string; redactedSecret: string } {
  const raw = randomBytes(24).toString("hex");
  const secret = `whsec_${raw}`;
  const redactedSecret = `whsec_${raw.slice(0, 4)}***${raw.slice(-4)}`;
  return { secret, redactedSecret };
}

export interface OutboxListParams {
  limit?: number;
  offset?: number;
  status?: OutboxStatus;
}

export interface OutboxRepository {
  enqueue(eventName: string, payload: unknown): Promise<OutboxEventDTO>;
  claimDue(limit?: number): Promise<OutboxEventDTO[]>;
  markDelivered(id: string): Promise<void>;
  markRetryOrFailed(
    id: string,
    attempts: number,
    errorMessage: string,
    maxAttempts?: number,
  ): Promise<void>;
  list(limit?: number): Promise<OutboxEventDTO[]>;
  listPaginated(
    params?: OutboxListParams,
  ): Promise<{ events: OutboxEventDTO[]; count: number }>;
}

export class InMemoryOutboxRepository implements OutboxRepository {
  private readonly items = new Map<string, OutboxEventDTO>();

  async enqueue(eventName: string, payload: unknown): Promise<OutboxEventDTO> {
    const now = new Date().toISOString();
    const dto: OutboxEventDTO = {
      id: generateEntityId("evt"),
      eventName,
      payload,
      status: "pending",
      attempts: 0,
      lastError: null,
      nextRetryAt: now,
      createdAt: now,
      deliveredAt: null,
    };
    this.items.set(dto.id, dto);
    return dto;
  }

  async claimDue(limit = 25): Promise<OutboxEventDTO[]> {
    const now = Date.now();
    return Array.from(this.items.values())
      .filter(
        (item) =>
          item.status === "pending" && new Date(item.nextRetryAt).getTime() <= now,
      )
      .slice(0, limit);
  }

  async markDelivered(id: string): Promise<void> {
    const item = this.items.get(id);
    if (!item) return;
    item.status = "delivered";
    item.deliveredAt = new Date().toISOString();
  }

  async markRetryOrFailed(
    id: string,
    attempts: number,
    errorMessage: string,
    maxAttempts = 5,
  ): Promise<void> {
    const item = this.items.get(id);
    if (!item) return;
    item.attempts = attempts;
    item.lastError = errorMessage;
    if (attempts >= maxAttempts) {
      item.status = "failed";
      return;
    }
    const backoffMs = Math.min(60_000, 1000 * 2 ** attempts);
    item.nextRetryAt = new Date(Date.now() + backoffMs).toISOString();
  }

  async list(limit = 50): Promise<OutboxEventDTO[]> {
    const { events } = await this.listPaginated({ limit, offset: 0 });
    return events;
  }

  async listPaginated(
    params: OutboxListParams = {},
  ): Promise<{ events: OutboxEventDTO[]; count: number }> {
    const limit = params.limit ?? 20;
    const offset = params.offset ?? 0;
    const filtered = Array.from(this.items.values())
      .filter((item) => (!params.status ? true : item.status === params.status))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return {
      events: filtered.slice(offset, offset + limit),
      count: filtered.length,
    };
  }
}

export class PostgresOutboxRepository implements OutboxRepository {
  constructor(private readonly db: NodePgDatabase<Record<string, unknown>>) {}

  private toDTO(row: typeof eventOutbox.$inferSelect): OutboxEventDTO {
    return {
      id: row.id,
      eventName: row.eventName,
      payload: row.payload,
      status: row.status as OutboxStatus,
      attempts: row.attempts,
      lastError: row.lastError ?? null,
      nextRetryAt: row.nextRetryAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
      deliveredAt: row.deliveredAt ? row.deliveredAt.toISOString() : null,
    };
  }

  async enqueue(eventName: string, payload: unknown): Promise<OutboxEventDTO> {
    const [row] = await this.db
      .insert(eventOutbox)
      .values({
        id: generateEntityId("evt"),
        eventName,
        payload,
        status: "pending",
      })
      .returning();
    return this.toDTO(row!);
  }

  async claimDue(limit = 25): Promise<OutboxEventDTO[]> {
    const rows = await this.db
      .select()
      .from(eventOutbox)
      .where(
        and(
          eq(eventOutbox.status, "pending"),
          lte(eventOutbox.nextRetryAt, new Date()),
        ),
      )
      .limit(limit);
    return rows.map((r) => this.toDTO(r));
  }

  async markDelivered(id: string): Promise<void> {
    await this.db
      .update(eventOutbox)
      .set({ status: "delivered", deliveredAt: new Date() })
      .where(eq(eventOutbox.id, id));
  }

  async markRetryOrFailed(
    id: string,
    attempts: number,
    errorMessage: string,
    maxAttempts = 5,
  ): Promise<void> {
    const failed = attempts >= maxAttempts;
    const backoffMs = Math.min(60_000, 1000 * 2 ** attempts);
    await this.db
      .update(eventOutbox)
      .set({
        attempts,
        lastError: errorMessage,
        status: failed ? "failed" : "pending",
        nextRetryAt: new Date(Date.now() + backoffMs),
      })
      .where(eq(eventOutbox.id, id));
  }

  async list(limit = 50): Promise<OutboxEventDTO[]> {
    const { events } = await this.listPaginated({ limit, offset: 0 });
    return events;
  }

  async listPaginated(
    params: OutboxListParams = {},
  ): Promise<{ events: OutboxEventDTO[]; count: number }> {
    const limit = params.limit ?? 20;
    const offset = params.offset ?? 0;
    const whereClause = params.status ? eq(eventOutbox.status, params.status) : undefined;

    const [rows, countRows] = await Promise.all([
      whereClause
        ? this.db
            .select()
            .from(eventOutbox)
            .where(whereClause)
            .orderBy(desc(eventOutbox.createdAt))
            .limit(limit)
            .offset(offset)
        : this.db
            .select()
            .from(eventOutbox)
            .orderBy(desc(eventOutbox.createdAt))
            .limit(limit)
            .offset(offset),
      whereClause
        ? this.db
            .select({ count: sql<number>`count(*)::int` })
            .from(eventOutbox)
            .where(whereClause)
        : this.db.select({ count: sql<number>`count(*)::int` }).from(eventOutbox),
    ]);

    return {
      events: rows.map((r) => this.toDTO(r)),
      count: Number(countRows[0]?.count ?? 0),
    };
  }
}

export interface WebhookRepository {
  list(): Promise<WebhookEndpointDTO[]>;
  listActiveForEvent(eventName: string): Promise<WebhookEndpointDTO[]>;
  create(input: CreateWebhookInput): Promise<WebhookEndpointDTO>;
  update(id: string, input: UpdateWebhookInput): Promise<WebhookEndpointDTO | null>;
  delete(id: string): Promise<boolean>;
}

function matchesEventPattern(patterns: string[], eventName: string): boolean {
  return patterns.some((pattern) => {
    if (pattern === "*" || pattern === eventName) return true;
    if (pattern.endsWith(".*")) {
      return eventName.startsWith(pattern.slice(0, -1));
    }
    return false;
  });
}

export class InMemoryWebhookRepository implements WebhookRepository {
  private readonly items = new Map<string, WebhookEndpointDTO>();

  async list(): Promise<WebhookEndpointDTO[]> {
    return Array.from(this.items.values());
  }

  async listActiveForEvent(eventName: string): Promise<WebhookEndpointDTO[]> {
    return Array.from(this.items.values()).filter(
      (wh) => wh.isActive && matchesEventPattern(wh.events, eventName),
    );
  }

  async create(input: CreateWebhookInput): Promise<WebhookEndpointDTO> {
    const { secret, redactedSecret } = generateWebhookSecret();
    const now = new Date().toISOString();
    const dto: WebhookEndpointDTO = {
      id: generateEntityId("wh"),
      url: input.url,
      events: [...input.events],
      secret,
      redactedSecret,
      isActive: input.isActive ?? true,
      description: input.description ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.items.set(dto.id, dto);
    return dto;
  }

  async update(
    id: string,
    input: UpdateWebhookInput,
  ): Promise<WebhookEndpointDTO | null> {
    const existing = this.items.get(id);
    if (!existing) return null;
    if (input.url !== undefined) existing.url = input.url;
    if (input.events !== undefined) existing.events = [...input.events];
    if (input.isActive !== undefined) existing.isActive = input.isActive;
    if (input.description !== undefined) existing.description = input.description ?? null;
    existing.updatedAt = new Date().toISOString();
    return { ...existing };
  }

  async delete(id: string): Promise<boolean> {
    return this.items.delete(id);
  }
}

export class PostgresWebhookRepository implements WebhookRepository {
  constructor(private readonly db: NodePgDatabase<Record<string, unknown>>) {}

  private toDTO(row: typeof webhookEndpoints.$inferSelect): WebhookEndpointDTO {
    return {
      id: row.id,
      url: row.url,
      events: row.events ?? [],
      secret: row.secret,
      redactedSecret: row.redactedSecret,
      isActive: row.isActive,
      description: row.description ?? null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async list(): Promise<WebhookEndpointDTO[]> {
    const rows = await this.db
      .select()
      .from(webhookEndpoints)
      .orderBy(desc(webhookEndpoints.createdAt));
    return rows.map((r) => this.toDTO(r));
  }

  async listActiveForEvent(eventName: string): Promise<WebhookEndpointDTO[]> {
    const rows = await this.db
      .select()
      .from(webhookEndpoints)
      .where(eq(webhookEndpoints.isActive, true));
    return rows
      .map((r) => this.toDTO(r))
      .filter((wh) => matchesEventPattern(wh.events, eventName));
  }

  async create(input: CreateWebhookInput): Promise<WebhookEndpointDTO> {
    const { secret, redactedSecret } = generateWebhookSecret();
    const [row] = await this.db
      .insert(webhookEndpoints)
      .values({
        id: generateEntityId("wh"),
        url: input.url,
        events: input.events,
        secret,
        redactedSecret,
        isActive: input.isActive ?? true,
        description: input.description ?? null,
      })
      .returning();
    return this.toDTO(row!);
  }

  async update(
    id: string,
    input: UpdateWebhookInput,
  ): Promise<WebhookEndpointDTO | null> {
    const values: Partial<typeof webhookEndpoints.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.url !== undefined) values.url = input.url;
    if (input.events !== undefined) values.events = input.events;
    if (input.isActive !== undefined) values.isActive = input.isActive;
    if (input.description !== undefined) values.description = input.description ?? null;

    const rows = await this.db
      .update(webhookEndpoints)
      .set(values)
      .where(eq(webhookEndpoints.id, id))
      .returning();
    return rows[0] ? this.toDTO(rows[0]) : null;
  }

  async delete(id: string): Promise<boolean> {
    const rows = await this.db
      .delete(webhookEndpoints)
      .where(eq(webhookEndpoints.id, id))
      .returning({ id: webhookEndpoints.id });
    return rows.length > 0;
  }
}
