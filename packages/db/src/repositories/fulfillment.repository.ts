import { eq, inArray } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type {
  CheckoutAddressDTO,
  FulfillmentDTO,
  FulfillmentItemSnapshot,
} from "@zay/types";
import { generateEntityId } from "../id.js";
import { fulfillments } from "../schemas/fulfillment.js";

export interface CreateFulfillmentRecordInput {
  providerId: string;
  locationId?: string | null;
  externalShipmentId?: string | null;
  trackingNumber?: string | null;
  items: FulfillmentItemSnapshot[];
  shippingAddress?: CheckoutAddressDTO | null;
  metadata?: Record<string, unknown> | null;
}

export interface FulfillmentRepository {
  create(input: CreateFulfillmentRecordInput): Promise<FulfillmentDTO>;
  findById(id: string): Promise<FulfillmentDTO | null>;
  findByIds(ids: string[]): Promise<FulfillmentDTO[]>;
  updateMetadata(id: string, patch: Record<string, unknown>): Promise<FulfillmentDTO | null>;
  markShipped(id: string, trackingNumber?: string): Promise<FulfillmentDTO | null>;
  markDelivered(id: string): Promise<FulfillmentDTO | null>;
  cancel(id: string): Promise<FulfillmentDTO | null>;
}

function toDTO(row: typeof fulfillments.$inferSelect): FulfillmentDTO {
  return {
    id: row.id,
    providerId: row.providerId,
    locationId: row.locationId ?? null,
    externalShipmentId: row.externalShipmentId ?? null,
    trackingNumber: row.trackingNumber ?? null,
    status: row.status as FulfillmentDTO["status"],
    items: row.items ?? [],
    shippingAddress: row.shippingAddress ?? null,
    shippedAt: row.shippedAt ? row.shippedAt.toISOString() : null,
    deliveredAt: row.deliveredAt ? row.deliveredAt.toISOString() : null,
    canceledAt: row.canceledAt ? row.canceledAt.toISOString() : null,
    metadata: row.metadata ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export class InMemoryFulfillmentRepository implements FulfillmentRepository {
  private readonly items = new Map<string, FulfillmentDTO>();

  async create(input: CreateFulfillmentRecordInput): Promise<FulfillmentDTO> {
    const id = generateEntityId("ful");
    const now = new Date().toISOString();
    const dto: FulfillmentDTO = {
      id,
      providerId: input.providerId,
      locationId: input.locationId ?? null,
      externalShipmentId: input.externalShipmentId ?? null,
      trackingNumber: input.trackingNumber ?? null,
      status: "created",
      items: input.items,
      shippingAddress: input.shippingAddress ?? null,
      shippedAt: null,
      deliveredAt: null,
      canceledAt: null,
      metadata: input.metadata ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.items.set(id, dto);
    return dto;
  }

  async updateMetadata(
    id: string,
    patch: Record<string, unknown>,
  ): Promise<FulfillmentDTO | null> {
    const existing = this.items.get(id);
    if (!existing) return null;
    existing.metadata = { ...(existing.metadata ?? {}), ...patch };
    existing.updatedAt = new Date().toISOString();
    return { ...existing };
  }

  async findById(id: string): Promise<FulfillmentDTO | null> {
    const item = this.items.get(id);
    return item ? { ...item } : null;
  }

  async findByIds(ids: string[]): Promise<FulfillmentDTO[]> {
    return ids
      .map((id) => this.items.get(id))
      .filter((f): f is FulfillmentDTO => Boolean(f));
  }

  async markShipped(id: string, trackingNumber?: string): Promise<FulfillmentDTO | null> {
    const existing = this.items.get(id);
    if (!existing) return null;
    const now = new Date().toISOString();
    existing.status = "shipped";
    if (trackingNumber) existing.trackingNumber = trackingNumber;
    existing.shippedAt = now;
    existing.updatedAt = now;
    return { ...existing };
  }

  async markDelivered(id: string): Promise<FulfillmentDTO | null> {
    const existing = this.items.get(id);
    if (!existing) return null;
    const now = new Date().toISOString();
    existing.status = "delivered";
    existing.shippedAt = existing.shippedAt ?? now;
    existing.deliveredAt = now;
    existing.updatedAt = now;
    return { ...existing };
  }

  async cancel(id: string): Promise<FulfillmentDTO | null> {
    const existing = this.items.get(id);
    if (!existing) return null;
    const now = new Date().toISOString();
    existing.status = "canceled";
    existing.canceledAt = now;
    existing.updatedAt = now;
    return { ...existing };
  }
}

export class PostgresFulfillmentRepository implements FulfillmentRepository {
  constructor(private readonly db: NodePgDatabase<Record<string, unknown>>) {}

  async create(input: CreateFulfillmentRecordInput): Promise<FulfillmentDTO> {
    const id = generateEntityId("ful");
    const [row] = await this.db
      .insert(fulfillments)
      .values({
        id,
        providerId: input.providerId,
        locationId: input.locationId ?? null,
        externalShipmentId: input.externalShipmentId ?? null,
        trackingNumber: input.trackingNumber ?? null,
        status: "created",
        items: input.items,
        shippingAddress: input.shippingAddress ?? null,
        metadata: input.metadata ?? null,
      })
      .returning();
    return toDTO(row!);
  }

  async updateMetadata(
    id: string,
    patch: Record<string, unknown>,
  ): Promise<FulfillmentDTO | null> {
    const existing = await this.findById(id);
    if (!existing) return null;
    const rows = await this.db
      .update(fulfillments)
      .set({
        metadata: { ...(existing.metadata ?? {}), ...patch },
        updatedAt: new Date(),
      })
      .where(eq(fulfillments.id, id))
      .returning();
    return rows[0] ? toDTO(rows[0]) : null;
  }

  async findById(id: string): Promise<FulfillmentDTO | null> {
    const rows = await this.db
      .select()
      .from(fulfillments)
      .where(eq(fulfillments.id, id))
      .limit(1);
    return rows[0] ? toDTO(rows[0]) : null;
  }

  async findByIds(ids: string[]): Promise<FulfillmentDTO[]> {
    if (ids.length === 0) return [];
    const rows = await this.db
      .select()
      .from(fulfillments)
      .where(inArray(fulfillments.id, ids));
    return rows.map(toDTO);
  }

  async markShipped(id: string, trackingNumber?: string): Promise<FulfillmentDTO | null> {
    const now = new Date();
    const values: Partial<typeof fulfillments.$inferInsert> = {
      status: "shipped",
      shippedAt: now,
      updatedAt: now,
    };
    if (trackingNumber) values.trackingNumber = trackingNumber;
    const rows = await this.db
      .update(fulfillments)
      .set(values)
      .where(eq(fulfillments.id, id))
      .returning();
    return rows[0] ? toDTO(rows[0]) : null;
  }

  async markDelivered(id: string): Promise<FulfillmentDTO | null> {
    const now = new Date();
    const rows = await this.db
      .update(fulfillments)
      .set({
        status: "delivered",
        deliveredAt: now,
        updatedAt: now,
      })
      .where(eq(fulfillments.id, id))
      .returning();
    return rows[0] ? toDTO(rows[0]) : null;
  }

  async cancel(id: string): Promise<FulfillmentDTO | null> {
    const now = new Date();
    const rows = await this.db
      .update(fulfillments)
      .set({ status: "canceled", canceledAt: now, updatedAt: now })
      .where(eq(fulfillments.id, id))
      .returning();
    return rows[0] ? toDTO(rows[0]) : null;
  }
}
