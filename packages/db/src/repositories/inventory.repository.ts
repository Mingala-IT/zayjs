import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type {
  CreateInventoryItemInput,
  CreateReservationInput,
  InventoryItemDTO,
  InventoryLevelDTO,
  ReservationItemDTO,
  UpsertInventoryLevelInput,
} from "@zay/types";
import { generateEntityId } from "../id.js";
import {
  inventoryItems,
  inventoryLevels,
  reservationItems,
} from "../schemas/inventory.js";
import { SoftDeletableMemoryMap } from "./in-memory-helpers.js";

export class InsufficientInventoryError extends Error {
  readonly inventoryItemId: string;
  readonly locationId: string;
  readonly requested: number;
  readonly available: number;

  constructor(params: {
    inventoryItemId: string;
    locationId: string;
    requested: number;
    available: number;
  }) {
    super(
      `Insufficient inventory for item "${params.inventoryItemId}" at location "${params.locationId}": requested ${params.requested}, available ${params.available}`,
    );
    this.name = "InsufficientInventoryError";
    this.inventoryItemId = params.inventoryItemId;
    this.locationId = params.locationId;
    this.requested = params.requested;
    this.available = params.available;
  }
}

export interface CommitShipmentStockInput {
  inventoryItemId: string;
  locationId: string;
  lineItemId?: string | null;
  quantity: number;
}

export interface RestoreShipmentStockInput {
  inventoryItemId: string;
  locationId: string;
  lineItemId?: string | null;
  quantity: number;
  restoreReservationQuantity: number;
  description?: string;
}

export interface AllocateReservationItemInput {
  inventoryItemId: string;
  candidateLocationIds: string[];
  quantity: number;
  lineItemId?: string | null;
  allowBackorder?: boolean;
  description?: string;
}

function computeAllocationSplits(
  inputs: AllocateReservationItemInput[],
  availableMap: Map<string, number>,
): Array<{
  inventoryItemId: string;
  locationId: string;
  quantity: number;
  lineItemId?: string | null;
  allowBackorder: boolean;
  description?: string;
}> {
  const getKey = (itemId: string, locId: string) => `${itemId}::${locId}`;
  const planned: Array<{
    inventoryItemId: string;
    locationId: string;
    quantity: number;
    lineItemId?: string | null;
    allowBackorder: boolean;
    description?: string;
  }> = [];

  for (const req of inputs) {
    if (req.quantity <= 0 || req.candidateLocationIds.length === 0) continue;

    const fullFitLocation = req.candidateLocationIds.find(
      (locId) => (availableMap.get(getKey(req.inventoryItemId, locId)) ?? 0) >= req.quantity,
    );

    if (fullFitLocation) {
      const k = getKey(req.inventoryItemId, fullFitLocation);
      availableMap.set(k, (availableMap.get(k) ?? 0) - req.quantity);
      planned.push({
        inventoryItemId: req.inventoryItemId,
        locationId: fullFitLocation,
        quantity: req.quantity,
        lineItemId: req.lineItemId,
        allowBackorder: Boolean(req.allowBackorder),
        description: req.description,
      });
      continue;
    }

    const totalAvail = req.candidateLocationIds.reduce(
      (sum, locId) => sum + Math.max(0, availableMap.get(getKey(req.inventoryItemId, locId)) ?? 0),
      0,
    );

    if (totalAvail >= req.quantity) {
      let remaining = req.quantity;
      for (const locId of req.candidateLocationIds) {
        if (remaining <= 0) break;
        const k = getKey(req.inventoryItemId, locId);
        const avail = Math.max(0, availableMap.get(k) ?? 0);
        if (avail === 0) continue;
        const take = Math.min(avail, remaining);
        availableMap.set(k, avail - take);
        planned.push({
          inventoryItemId: req.inventoryItemId,
          locationId: locId,
          quantity: take,
          lineItemId: req.lineItemId,
          allowBackorder: Boolean(req.allowBackorder),
          description: req.description,
        });
        remaining -= take;
      }
      continue;
    }

    const primaryLoc = req.candidateLocationIds[0]!;
    const primaryKey = getKey(req.inventoryItemId, primaryLoc);
    if (req.allowBackorder && availableMap.has(primaryKey)) {
      availableMap.set(primaryKey, (availableMap.get(primaryKey) ?? 0) - req.quantity);
      planned.push({
        inventoryItemId: req.inventoryItemId,
        locationId: primaryLoc,
        quantity: req.quantity,
        lineItemId: req.lineItemId,
        allowBackorder: true,
        description: req.description,
      });
      continue;
    }

    throw new InsufficientInventoryError({
      inventoryItemId: req.inventoryItemId,
      locationId: primaryLoc,
      requested: req.quantity,
      available: availableMap.get(primaryKey) ?? 0,
    });
  }

  return planned;
}

export interface InventoryRepository {
  listItems(): Promise<InventoryItemDTO[]>;
  findItemById(id: string): Promise<InventoryItemDTO | null>;
  findItemsByIds(ids: string[]): Promise<InventoryItemDTO[]>;
  createItem(input: CreateInventoryItemInput): Promise<InventoryItemDTO>;
  deleteItem(id: string): Promise<boolean>;
  upsertLevel(inventoryItemId: string, input: UpsertInventoryLevelInput): Promise<InventoryLevelDTO>;
  adjustLevel(inventoryItemId: string, locationId: string, delta: number): Promise<InventoryLevelDTO | null>;
  listReservations(filters?: { inventoryItemId?: string; lineItemId?: string }): Promise<ReservationItemDTO[]>;
  createReservation(input: CreateReservationInput): Promise<ReservationItemDTO>;
  allocateAndReserve(inputs: AllocateReservationItemInput[]): Promise<ReservationItemDTO[]>;
  deleteReservation(id: string): Promise<boolean>;
  commitShipmentStock(
    input: CommitShipmentStockInput,
  ): Promise<{ level: InventoryLevelDTO | null; consumedFromReservations: number }>;
  restoreShipmentStock(input: RestoreShipmentStockInput): Promise<InventoryLevelDTO | null>;
}

function toLevelDTO(row: typeof inventoryLevels.$inferSelect): InventoryLevelDTO {
  return {
    id: row.id,
    inventoryItemId: row.inventoryItemId,
    locationId: row.locationId,
    stockedQuantity: row.stockedQuantity,
    reservedQuantity: row.reservedQuantity,
    incomingQuantity: row.incomingQuantity,
    availableQuantity: row.stockedQuantity - row.reservedQuantity,
  };
}

function toReservationDTO(row: typeof reservationItems.$inferSelect): ReservationItemDTO {
  return {
    id: row.id,
    inventoryItemId: row.inventoryItemId,
    locationId: row.locationId,
    lineItemId: row.lineItemId ?? null,
    quantity: row.quantity,
    description: row.description ?? null,
    allowBackorder: row.allowBackorder,
    metadata: row.metadata ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export class InMemoryInventoryRepository implements InventoryRepository {
  private readonly items = new Map<string, Omit<InventoryItemDTO, "levels">>();
  private readonly levels = new Map<string, InventoryLevelDTO>();
  private readonly reservations = new SoftDeletableMemoryMap<ReservationItemDTO>();

  private levelKey(itemId: string, locationId: string): string {
    return `${itemId}::${locationId}`;
  }

  private hydrateItem(base: Omit<InventoryItemDTO, "levels">): InventoryItemDTO {
    const itemLevels = Array.from(this.levels.values())
      .filter((l) => l.inventoryItemId === base.id)
      .map((l) => ({ ...l, availableQuantity: l.stockedQuantity - l.reservedQuantity }));
    return { ...base, levels: itemLevels };
  }

  async listItems(): Promise<InventoryItemDTO[]> {
    return Array.from(this.items.values()).map((i) => this.hydrateItem(i));
  }

  async findItemById(id: string): Promise<InventoryItemDTO | null> {
    const base = this.items.get(id);
    return base ? this.hydrateItem(base) : null;
  }

  async findItemsByIds(ids: string[]): Promise<InventoryItemDTO[]> {
    return ids
      .map((id) => this.items.get(id))
      .filter((i): i is Omit<InventoryItemDTO, "levels"> => Boolean(i))
      .map((i) => this.hydrateItem(i));
  }

  async createItem(input: CreateInventoryItemInput): Promise<InventoryItemDTO> {
    const id = generateEntityId("iitem");
    const now = new Date().toISOString();
    const base: Omit<InventoryItemDTO, "levels"> = {
      id,
      sku: input.sku ?? null,
      title: input.title ?? null,
      description: input.description ?? null,
      requiresShipping: input.requiresShipping ?? true,
      weight: input.weight ?? null,
      hsCode: input.hsCode ?? null,
      originCountry: input.originCountry ?? null,
      metadata: input.metadata ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.items.set(id, base);
    return this.hydrateItem(base);
  }

  async deleteItem(id: string): Promise<boolean> {
    for (const [key, lvl] of this.levels.entries()) {
      if (lvl.inventoryItemId === id) this.levels.delete(key);
    }
    return this.items.delete(id);
  }

  async upsertLevel(
    inventoryItemId: string,
    input: UpsertInventoryLevelInput,
  ): Promise<InventoryLevelDTO> {
    const key = this.levelKey(inventoryItemId, input.locationId);
    const existing = this.levels.get(key);
    const stocked = input.stockedQuantity ?? existing?.stockedQuantity ?? 0;
    const incoming = input.incomingQuantity ?? existing?.incomingQuantity ?? 0;
    const reserved = existing?.reservedQuantity ?? 0;

    const dto: InventoryLevelDTO = {
      id: existing?.id ?? generateEntityId("ilev"),
      inventoryItemId,
      locationId: input.locationId,
      stockedQuantity: stocked,
      reservedQuantity: reserved,
      incomingQuantity: incoming,
      availableQuantity: stocked - reserved,
    };
    this.levels.set(key, dto);
    return { ...dto };
  }

  async adjustLevel(
    inventoryItemId: string,
    locationId: string,
    delta: number,
  ): Promise<InventoryLevelDTO | null> {
    const key = this.levelKey(inventoryItemId, locationId);
    const existing = this.levels.get(key);
    if (!existing) return null;
    existing.stockedQuantity = Math.max(0, existing.stockedQuantity + delta);
    existing.availableQuantity = existing.stockedQuantity - existing.reservedQuantity;
    return { ...existing };
  }

  async listReservations(filters?: {
    inventoryItemId?: string;
    lineItemId?: string;
  }): Promise<ReservationItemDTO[]> {
    let list = this.reservations.values();
    if (filters?.inventoryItemId) {
      list = list.filter((r) => r.inventoryItemId === filters.inventoryItemId);
    }
    if (filters?.lineItemId) {
      list = list.filter((r) => r.lineItemId === filters.lineItemId);
    }
    return list;
  }

  async createReservation(input: CreateReservationInput): Promise<ReservationItemDTO> {
    const key = this.levelKey(input.inventoryItemId, input.locationId);
    const level = this.levels.get(key);
    const available = level ? level.stockedQuantity - level.reservedQuantity : 0;

    if (!level || (!input.allowBackorder && available < input.quantity)) {
      throw new InsufficientInventoryError({
        inventoryItemId: input.inventoryItemId,
        locationId: input.locationId,
        requested: input.quantity,
        available,
      });
    }

    level.reservedQuantity += input.quantity;
    level.availableQuantity = level.stockedQuantity - level.reservedQuantity;

    const now = new Date().toISOString();
    const dto: ReservationItemDTO = {
      id: generateEntityId("resitem"),
      inventoryItemId: input.inventoryItemId,
      locationId: input.locationId,
      lineItemId: input.lineItemId ?? null,
      quantity: input.quantity,
      description: input.description ?? null,
      allowBackorder: input.allowBackorder ?? false,
      metadata: input.metadata ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.reservations.set(dto.id, dto);
    return dto;
  }

  async deleteReservation(id: string): Promise<boolean> {
    const res = this.reservations.get(id);
    if (!res) return false;
    const key = this.levelKey(res.inventoryItemId, res.locationId);
    const level = this.levels.get(key);
    if (level) {
      level.reservedQuantity = Math.max(0, level.reservedQuantity - res.quantity);
      level.availableQuantity = level.stockedQuantity - level.reservedQuantity;
    }
    return this.reservations.softDelete(id);
  }

  async commitShipmentStock(
    input: CommitShipmentStockInput,
  ): Promise<{ level: InventoryLevelDTO | null; consumedFromReservations: number }> {
    const qty = Math.max(0, input.quantity);
    if (qty === 0) {
      const existing = this.levels.get(this.levelKey(input.inventoryItemId, input.locationId));
      return { level: existing ? { ...existing } : null, consumedFromReservations: 0 };
    }

    const candidates = this.reservations
      .values()
      .filter(
        (r) =>
          r.inventoryItemId === input.inventoryItemId && r.locationId === input.locationId,
      )
      .sort((a, b) => {
        if (input.lineItemId) {
          const aMatch = a.lineItemId === input.lineItemId ? 0 : 1;
          const bMatch = b.lineItemId === input.lineItemId ? 0 : 1;
          if (aMatch !== bMatch) return aMatch - bMatch;
        }
        return a.createdAt.localeCompare(b.createdAt);
      });

    let remainingToConsume = qty;
    let consumed = 0;
    const now = new Date().toISOString();

    for (const res of candidates) {
      if (remainingToConsume <= 0) break;
      const take = Math.min(res.quantity, remainingToConsume);
      if (take >= res.quantity) {
        this.reservations.softDelete(res.id);
      } else {
        res.quantity -= take;
        res.updatedAt = now;
      }
      remainingToConsume -= take;
      consumed += take;
    }

    const key = this.levelKey(input.inventoryItemId, input.locationId);
    const level = this.levels.get(key);
    if (!level) {
      return { level: null, consumedFromReservations: consumed };
    }

    level.stockedQuantity = Math.max(0, level.stockedQuantity - qty);
    level.reservedQuantity = Math.max(0, level.reservedQuantity - consumed);
    level.availableQuantity = level.stockedQuantity - level.reservedQuantity;
    return { level: { ...level }, consumedFromReservations: consumed };
  }

  async allocateAndReserve(inputs: AllocateReservationItemInput[]): Promise<ReservationItemDTO[]> {
    if (inputs.length === 0) return [];
    const scratchAvail = new Map<string, number>();
    for (const [k, level] of this.levels.entries()) {
      scratchAvail.set(k, level.stockedQuantity - level.reservedQuantity);
    }

    const splits = computeAllocationSplits(inputs, scratchAvail);
    const created: ReservationItemDTO[] = [];
    for (const split of splits) {
      created.push(await this.createReservation(split));
    }
    return created;
  }

  async restoreShipmentStock(input: RestoreShipmentStockInput): Promise<InventoryLevelDTO | null> {
    const key = this.levelKey(input.inventoryItemId, input.locationId);
    const level = this.levels.get(key);
    if (!level) return null;

    level.stockedQuantity += Math.max(0, input.quantity);
    level.reservedQuantity += Math.max(0, input.restoreReservationQuantity);
    level.availableQuantity = level.stockedQuantity - level.reservedQuantity;

    if (input.restoreReservationQuantity > 0) {
      const now = new Date().toISOString();
      const restored: ReservationItemDTO = {
        id: generateEntityId("resitem"),
        inventoryItemId: input.inventoryItemId,
        locationId: input.locationId,
        lineItemId: input.lineItemId ?? null,
        quantity: input.restoreReservationQuantity,
        description: input.description ?? "Restored shipment reservation",
        allowBackorder: true,
        metadata: null,
        createdAt: now,
        updatedAt: now,
      };
      this.reservations.set(restored.id, restored);
    }

    return { ...level };
  }
}

export class PostgresInventoryRepository implements InventoryRepository {
  constructor(private readonly db: NodePgDatabase<Record<string, unknown>>) {}

  private async hydrateItems(
    rows: Array<typeof inventoryItems.$inferSelect>,
  ): Promise<InventoryItemDTO[]> {
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    const levelRows = await this.db
      .select()
      .from(inventoryLevels)
      .where(
        and(
          inArray(inventoryLevels.inventoryItemId, ids),
          isNull(inventoryLevels.deletedAt),
        ),
      );

    const byItem = new Map<string, InventoryLevelDTO[]>();
    for (const lvl of levelRows) {
      const list = byItem.get(lvl.inventoryItemId) ?? [];
      list.push(toLevelDTO(lvl));
      byItem.set(lvl.inventoryItemId, list);
    }

    return rows.map((r) => ({
      id: r.id,
      sku: r.sku ?? null,
      title: r.title ?? null,
      description: r.description ?? null,
      requiresShipping: r.requiresShipping,
      weight: r.weight ?? null,
      hsCode: r.hsCode ?? null,
      originCountry: r.originCountry ?? null,
      levels: byItem.get(r.id) ?? [],
      metadata: r.metadata ?? null,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));
  }

  async listItems(): Promise<InventoryItemDTO[]> {
    const rows = await this.db
      .select()
      .from(inventoryItems)
      .where(isNull(inventoryItems.deletedAt));
    return this.hydrateItems(rows);
  }

  async findItemById(id: string): Promise<InventoryItemDTO | null> {
    const rows = await this.db
      .select()
      .from(inventoryItems)
      .where(and(eq(inventoryItems.id, id), isNull(inventoryItems.deletedAt)))
      .limit(1);
    const hydrated = await this.hydrateItems(rows);
    return hydrated[0] ?? null;
  }

  async findItemsByIds(ids: string[]): Promise<InventoryItemDTO[]> {
    if (ids.length === 0) return [];
    const rows = await this.db
      .select()
      .from(inventoryItems)
      .where(and(inArray(inventoryItems.id, ids), isNull(inventoryItems.deletedAt)));
    return this.hydrateItems(rows);
  }

  async createItem(input: CreateInventoryItemInput): Promise<InventoryItemDTO> {
    const id = generateEntityId("iitem");
    const [inserted] = await this.db
      .insert(inventoryItems)
      .values({
        id,
        sku: input.sku ?? null,
        title: input.title ?? null,
        description: input.description ?? null,
        requiresShipping: input.requiresShipping ?? true,
        weight: input.weight ?? null,
        hsCode: input.hsCode ?? null,
        originCountry: input.originCountry ?? null,
        metadata: input.metadata ?? null,
      })
      .returning();
    const hydrated = await this.hydrateItems(inserted ? [inserted] : []);
    return hydrated[0]!;
  }

  async deleteItem(id: string): Promise<boolean> {
    const rows = await this.db
      .delete(inventoryItems)
      .where(eq(inventoryItems.id, id))
      .returning({ id: inventoryItems.id });
    return rows.length > 0;
  }

  async upsertLevel(
    inventoryItemId: string,
    input: UpsertInventoryLevelInput,
  ): Promise<InventoryLevelDTO> {
    const existing = await this.db
      .select()
      .from(inventoryLevels)
      .where(
        and(
          eq(inventoryLevels.inventoryItemId, inventoryItemId),
          eq(inventoryLevels.locationId, input.locationId),
        ),
      )
      .limit(1);

    if (existing[0]) {
      const [updated] = await this.db
        .update(inventoryLevels)
        .set({
          stockedQuantity: input.stockedQuantity ?? existing[0].stockedQuantity,
          incomingQuantity: input.incomingQuantity ?? existing[0].incomingQuantity,
          deletedAt: null,
          updatedAt: new Date(),
        })
        .where(eq(inventoryLevels.id, existing[0].id))
        .returning();
      return toLevelDTO(updated!);
    }

    const [inserted] = await this.db
      .insert(inventoryLevels)
      .values({
        id: generateEntityId("ilev"),
        inventoryItemId,
        locationId: input.locationId,
        stockedQuantity: input.stockedQuantity ?? 0,
        reservedQuantity: 0,
        incomingQuantity: input.incomingQuantity ?? 0,
      })
      .returning();
    return toLevelDTO(inserted!);
  }

  async adjustLevel(
    inventoryItemId: string,
    locationId: string,
    delta: number,
  ): Promise<InventoryLevelDTO | null> {
    const rows = await this.db
      .update(inventoryLevels)
      .set({
        stockedQuantity: sql`GREATEST(0, ${inventoryLevels.stockedQuantity} + ${delta})`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(inventoryLevels.inventoryItemId, inventoryItemId),
          eq(inventoryLevels.locationId, locationId),
          isNull(inventoryLevels.deletedAt),
        ),
      )
      .returning();
    return rows[0] ? toLevelDTO(rows[0]) : null;
  }

  async listReservations(filters?: {
    inventoryItemId?: string;
    lineItemId?: string;
  }): Promise<ReservationItemDTO[]> {
    const conds = [isNull(reservationItems.deletedAt)];
    if (filters?.inventoryItemId) {
      conds.push(eq(reservationItems.inventoryItemId, filters.inventoryItemId));
    }
    if (filters?.lineItemId) {
      conds.push(eq(reservationItems.lineItemId, filters.lineItemId));
    }
    const rows = await this.db
      .select()
      .from(reservationItems)
      .where(and(...conds));
    return rows.map(toReservationDTO);
  }

  /**
   * Atomic oversell-proof reservation hold using a conditional UPDATE inside a PG transaction.
   */
  async createReservation(input: CreateReservationInput): Promise<ReservationItemDTO> {
    return this.db.transaction(async (tx) => {
      const conditions = [
        eq(inventoryLevels.inventoryItemId, input.inventoryItemId),
        eq(inventoryLevels.locationId, input.locationId),
        isNull(inventoryLevels.deletedAt),
      ];

      if (!input.allowBackorder) {
        conditions.push(
          sql`(${inventoryLevels.stockedQuantity} - ${inventoryLevels.reservedQuantity}) >= ${input.quantity}`,
        );
      }

      const updated = await tx
        .update(inventoryLevels)
        .set({
          reservedQuantity: sql`${inventoryLevels.reservedQuantity} + ${input.quantity}`,
          updatedAt: new Date(),
        })
        .where(and(...conditions))
        .returning();

      if (updated.length === 0) {
        const current = await tx
          .select()
          .from(inventoryLevels)
          .where(
            and(
              eq(inventoryLevels.inventoryItemId, input.inventoryItemId),
              eq(inventoryLevels.locationId, input.locationId),
              isNull(inventoryLevels.deletedAt),
            ),
          )
          .limit(1);
        const available = current[0]
          ? current[0].stockedQuantity - current[0].reservedQuantity
          : 0;
        throw new InsufficientInventoryError({
          inventoryItemId: input.inventoryItemId,
          locationId: input.locationId,
          requested: input.quantity,
          available,
        });
      }

      const [resRow] = await tx
        .insert(reservationItems)
        .values({
          id: generateEntityId("resitem"),
          inventoryItemId: input.inventoryItemId,
          locationId: input.locationId,
          lineItemId: input.lineItemId ?? null,
          quantity: input.quantity,
          description: input.description ?? null,
          allowBackorder: input.allowBackorder ?? false,
          metadata: input.metadata ?? null,
        })
        .returning();

      return toReservationDTO(resRow!);
    });
  }

  async deleteReservation(id: string): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const [existing] = await tx
        .update(reservationItems)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(reservationItems.id, id), isNull(reservationItems.deletedAt)))
        .returning();

      if (!existing) return false;

      await tx
        .update(inventoryLevels)
        .set({
          reservedQuantity: sql`GREATEST(0, ${inventoryLevels.reservedQuantity} - ${existing.quantity})`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(inventoryLevels.inventoryItemId, existing.inventoryItemId),
            eq(inventoryLevels.locationId, existing.locationId),
          ),
        );

      return true;
    });
  }

  async commitShipmentStock(
    input: CommitShipmentStockInput,
  ): Promise<{ level: InventoryLevelDTO | null; consumedFromReservations: number }> {
    const qty = Math.max(0, input.quantity);
    if (qty === 0) return { level: null, consumedFromReservations: 0 };

    return this.db.transaction(async (tx) => {
      const candidates = await tx
        .select()
        .from(reservationItems)
        .where(
          and(
            eq(reservationItems.inventoryItemId, input.inventoryItemId),
            eq(reservationItems.locationId, input.locationId),
            isNull(reservationItems.deletedAt),
          ),
        );

      const ordered = [...candidates].sort((a, b) => {
        if (input.lineItemId) {
          const aMatch = a.lineItemId === input.lineItemId ? 0 : 1;
          const bMatch = b.lineItemId === input.lineItemId ? 0 : 1;
          if (aMatch !== bMatch) return aMatch - bMatch;
        }
        return a.createdAt.getTime() - b.createdAt.getTime();
      });

      let remaining = qty;
      let consumed = 0;
      const now = new Date();

      for (const res of ordered) {
        if (remaining <= 0) break;
        const take = Math.min(res.quantity, remaining);
        if (take >= res.quantity) {
          await tx
            .update(reservationItems)
            .set({ deletedAt: now, updatedAt: now })
            .where(eq(reservationItems.id, res.id));
        } else {
          await tx
            .update(reservationItems)
            .set({ quantity: res.quantity - take, updatedAt: now })
            .where(eq(reservationItems.id, res.id));
        }
        remaining -= take;
        consumed += take;
      }

      const [updatedLevel] = await tx
        .update(inventoryLevels)
        .set({
          stockedQuantity: sql`GREATEST(0, ${inventoryLevels.stockedQuantity} - ${qty})`,
          reservedQuantity: sql`GREATEST(0, ${inventoryLevels.reservedQuantity} - ${consumed})`,
          updatedAt: now,
        })
        .where(
          and(
            eq(inventoryLevels.inventoryItemId, input.inventoryItemId),
            eq(inventoryLevels.locationId, input.locationId),
            isNull(inventoryLevels.deletedAt),
          ),
        )
        .returning();

      return {
        level: updatedLevel ? toLevelDTO(updatedLevel) : null,
        consumedFromReservations: consumed,
      };
    });
  }

  /**
   * Atomically locks candidate `inventory_level` rows (`SELECT ... FOR UPDATE`) in deterministic
   * `(inventoryItemId, locationId)` order, computes priority/split allocations, and inserts
   * reservations in a single database transaction so concurrent checkouts never oversell.
   */
  async allocateAndReserve(inputs: AllocateReservationItemInput[]): Promise<ReservationItemDTO[]> {
    if (inputs.length === 0) return [];

    const pairKeys = Array.from(
      new Set(
        inputs.flatMap((inp) =>
          inp.candidateLocationIds.map((locId) => `${inp.inventoryItemId}::${locId}`),
        ),
      ),
    ).sort();

    return this.db.transaction(async (tx) => {
      const availableMap = new Map<string, number>();

      for (const pair of pairKeys) {
        const [itemId, locId] = pair.split("::");
        if (!itemId || !locId) continue;
        const rows = await tx
          .select()
          .from(inventoryLevels)
          .where(
            and(
              eq(inventoryLevels.inventoryItemId, itemId),
              eq(inventoryLevels.locationId, locId),
              isNull(inventoryLevels.deletedAt),
            ),
          )
          .for("update");
        if (rows[0]) {
          availableMap.set(pair, rows[0].stockedQuantity - rows[0].reservedQuantity);
        }
      }

      const splits = computeAllocationSplits(inputs, availableMap);
      const created: ReservationItemDTO[] = [];
      const now = new Date();

      for (const split of splits) {
        await tx
          .update(inventoryLevels)
          .set({
            reservedQuantity: sql`${inventoryLevels.reservedQuantity} + ${split.quantity}`,
            updatedAt: now,
          })
          .where(
            and(
              eq(inventoryLevels.inventoryItemId, split.inventoryItemId),
              eq(inventoryLevels.locationId, split.locationId),
              isNull(inventoryLevels.deletedAt),
            ),
          );

        const [resRow] = await tx
          .insert(reservationItems)
          .values({
            id: generateEntityId("resitem"),
            inventoryItemId: split.inventoryItemId,
            locationId: split.locationId,
            lineItemId: split.lineItemId ?? null,
            quantity: split.quantity,
            description: split.description ?? null,
            allowBackorder: split.allowBackorder,
            metadata: null,
          })
          .returning();

        created.push(toReservationDTO(resRow!));
      }

      return created;
    });
  }

  async restoreShipmentStock(input: RestoreShipmentStockInput): Promise<InventoryLevelDTO | null> {
    return this.db.transaction(async (tx) => {
      const now = new Date();
      const [updatedLevel] = await tx
        .update(inventoryLevels)
        .set({
          stockedQuantity: sql`${inventoryLevels.stockedQuantity} + ${Math.max(0, input.quantity)}`,
          reservedQuantity: sql`${inventoryLevels.reservedQuantity} + ${Math.max(0, input.restoreReservationQuantity)}`,
          updatedAt: now,
        })
        .where(
          and(
            eq(inventoryLevels.inventoryItemId, input.inventoryItemId),
            eq(inventoryLevels.locationId, input.locationId),
            isNull(inventoryLevels.deletedAt),
          ),
        )
        .returning();

      if (input.restoreReservationQuantity > 0) {
        await tx.insert(reservationItems).values({
          id: generateEntityId("resitem"),
          inventoryItemId: input.inventoryItemId,
          locationId: input.locationId,
          lineItemId: input.lineItemId ?? null,
          quantity: input.restoreReservationQuantity,
          description: input.description ?? "Restored shipment reservation",
          allowBackorder: true,
        });
      }

      return updatedLevel ? toLevelDTO(updatedLevel) : null;
    });
  }
}
