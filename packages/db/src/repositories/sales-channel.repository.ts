import { and, eq, inArray, isNull } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type {
  CreateSalesChannelInput,
  SalesChannelDTO,
  UpdateSalesChannelInput,
} from "@zay/types";
import { generateEntityId } from "../id.js";
import { salesChannels } from "../schemas/sales-channel.js";
import { SoftDeletableMemoryMap } from "./in-memory-helpers.js";

export interface SalesChannelRepository {
  list(): Promise<SalesChannelDTO[]>;
  findById(id: string): Promise<SalesChannelDTO | null>;
  findByIds(ids: string[]): Promise<SalesChannelDTO[]>;
  findDefault(): Promise<SalesChannelDTO | null>;
  create(input: CreateSalesChannelInput): Promise<SalesChannelDTO>;
  update(id: string, input: UpdateSalesChannelInput): Promise<SalesChannelDTO | null>;
  softDelete(id: string): Promise<boolean>;
}

function toDTO(row: typeof salesChannels.$inferSelect): SalesChannelDTO {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? null,
    isDisabled: row.isDisabled,
    isDefault: row.isDefault,
    metadata: row.metadata ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export class InMemorySalesChannelRepository implements SalesChannelRepository {
  private readonly channels = new SoftDeletableMemoryMap<SalesChannelDTO>();

  async list(): Promise<SalesChannelDTO[]> {
    return this.channels.values();
  }

  async findById(id: string): Promise<SalesChannelDTO | null> {
    return this.channels.get(id) ?? null;
  }

  async findByIds(ids: string[]): Promise<SalesChannelDTO[]> {
    return ids.map((id) => this.channels.get(id)).filter((c): c is SalesChannelDTO => Boolean(c));
  }

  async findDefault(): Promise<SalesChannelDTO | null> {
    return this.channels.values().find((c) => c.isDefault) ?? null;
  }

  async create(input: CreateSalesChannelInput): Promise<SalesChannelDTO> {
    const id = generateEntityId("sc");
    const now = new Date().toISOString();
    const dto: SalesChannelDTO = {
      id,
      name: input.name,
      description: input.description ?? null,
      isDisabled: input.isDisabled ?? false,
      isDefault: input.isDefault ?? false,
      metadata: input.metadata ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.channels.set(id, dto);
    return dto;
  }

  async update(id: string, input: UpdateSalesChannelInput): Promise<SalesChannelDTO | null> {
    const existing = this.channels.get(id);
    if (!existing) return null;
    const updated: SalesChannelDTO = {
      ...existing,
      name: input.name ?? existing.name,
      description: input.description !== undefined ? input.description : existing.description,
      isDisabled: input.isDisabled ?? existing.isDisabled,
      isDefault: input.isDefault ?? existing.isDefault,
      metadata: input.metadata !== undefined ? input.metadata : existing.metadata,
      updatedAt: new Date().toISOString(),
    };
    this.channels.set(id, updated);
    return updated;
  }

  async softDelete(id: string): Promise<boolean> {
    return this.channels.softDelete(id);
  }
}

export class PostgresSalesChannelRepository implements SalesChannelRepository {
  constructor(private readonly db: NodePgDatabase<Record<string, unknown>>) {}

  async list(): Promise<SalesChannelDTO[]> {
    const rows = await this.db
      .select()
      .from(salesChannels)
      .where(isNull(salesChannels.deletedAt));
    return rows.map(toDTO);
  }

  async findById(id: string): Promise<SalesChannelDTO | null> {
    const rows = await this.db
      .select()
      .from(salesChannels)
      .where(and(eq(salesChannels.id, id), isNull(salesChannels.deletedAt)))
      .limit(1);
    return rows[0] ? toDTO(rows[0]) : null;
  }

  async findByIds(ids: string[]): Promise<SalesChannelDTO[]> {
    if (ids.length === 0) return [];
    const rows = await this.db
      .select()
      .from(salesChannels)
      .where(and(inArray(salesChannels.id, ids), isNull(salesChannels.deletedAt)));
    return rows.map(toDTO);
  }

  async findDefault(): Promise<SalesChannelDTO | null> {
    const rows = await this.db
      .select()
      .from(salesChannels)
      .where(and(eq(salesChannels.isDefault, true), isNull(salesChannels.deletedAt)))
      .limit(1);
    return rows[0] ? toDTO(rows[0]) : null;
  }

  async create(input: CreateSalesChannelInput): Promise<SalesChannelDTO> {
    const id = generateEntityId("sc");
    const [inserted] = await this.db
      .insert(salesChannels)
      .values({
        id,
        name: input.name,
        description: input.description ?? null,
        isDisabled: input.isDisabled ?? false,
        isDefault: input.isDefault ?? false,
        metadata: input.metadata ?? null,
      })
      .returning();
    return toDTO(inserted!);
  }

  async update(id: string, input: UpdateSalesChannelInput): Promise<SalesChannelDTO | null> {
    const values: Partial<typeof salesChannels.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.name !== undefined) values.name = input.name;
    if (input.description !== undefined) values.description = input.description;
    if (input.isDisabled !== undefined) values.isDisabled = input.isDisabled;
    if (input.isDefault !== undefined) values.isDefault = input.isDefault;
    if (input.metadata !== undefined) values.metadata = input.metadata;

    const rows = await this.db
      .update(salesChannels)
      .set(values)
      .where(and(eq(salesChannels.id, id), isNull(salesChannels.deletedAt)))
      .returning();
    return rows[0] ? toDTO(rows[0]) : null;
  }

  async softDelete(id: string): Promise<boolean> {
    const rows = await this.db
      .update(salesChannels)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(salesChannels.id, id), isNull(salesChannels.deletedAt)))
      .returning({ id: salesChannels.id });
    return rows.length > 0;
  }
}
