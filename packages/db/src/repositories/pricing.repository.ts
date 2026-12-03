import { and, eq, inArray, isNull } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type {
  CreatePriceListInput,
  PriceDTO,
  PriceInput,
  PriceListDTO,
  PriceListStatus,
  PriceListType,
  PriceSetDTO,
  UpdatePriceListInput,
} from "@zay/types";
import { generateEntityId } from "../id.js";
import { priceLists, prices, priceSets } from "../schemas/pricing.js";

export interface PricingRepository {
  createPriceSet(initialPrices: PriceInput[]): Promise<PriceSetDTO>;
  findPriceSetsByIds(ids: string[]): Promise<PriceSetDTO[]>;
  replacePriceSetPrices(priceSetId: string, nextPrices: PriceInput[]): Promise<PriceSetDTO | null>;
  deletePriceSet(id: string): Promise<boolean>;
  listPriceLists(): Promise<PriceListDTO[]>;
  findPriceListById(id: string): Promise<PriceListDTO | null>;
  createPriceList(input: CreatePriceListInput): Promise<PriceListDTO>;
  updatePriceList(id: string, input: UpdatePriceListInput): Promise<PriceListDTO | null>;
  addPricesToPriceList(
    priceListId: string,
    entries: Array<PriceInput & { priceSetId: string }>,
  ): Promise<PriceListDTO | null>;
  deletePriceList(id: string): Promise<boolean>;
  findActivePriceLists(now: Date): Promise<PriceListDTO[]>;
}

export class InMemoryPricingRepository implements PricingRepository {
  private readonly sets = new Map<string, PriceSetDTO>();
  private readonly lists = new Map<string, PriceListDTO>();

  async createPriceSet(initialPrices: PriceInput[]): Promise<PriceSetDTO> {
    const id = generateEntityId("pset");
    const now = new Date().toISOString();
    const dto: PriceSetDTO = {
      id,
      prices: initialPrices.map((p) => ({
        id: generateEntityId("price"),
        priceSetId: id,
        priceListId: null,
        currencyCode: p.currencyCode.toLowerCase(),
        amount: p.amount,
        minQuantity: p.minQuantity ?? null,
        maxQuantity: p.maxQuantity ?? null,
        rules: p.rules ?? null,
      })),
      createdAt: now,
      updatedAt: now,
    };
    this.sets.set(id, dto);
    return dto;
  }

  async findPriceSetsByIds(ids: string[]): Promise<PriceSetDTO[]> {
    return ids
      .map((id) => this.sets.get(id))
      .filter((s): s is PriceSetDTO => Boolean(s));
  }

  async replacePriceSetPrices(
    priceSetId: string,
    nextPrices: PriceInput[],
  ): Promise<PriceSetDTO | null> {
    const existing = this.sets.get(priceSetId);
    if (!existing) return null;
    const listPrices = existing.prices.filter((p) => p.priceListId !== null);
    const basePrices: PriceDTO[] = nextPrices.map((p) => ({
      id: generateEntityId("price"),
      priceSetId,
      priceListId: null,
      currencyCode: p.currencyCode.toLowerCase(),
      amount: p.amount,
      minQuantity: p.minQuantity ?? null,
      maxQuantity: p.maxQuantity ?? null,
      rules: p.rules ?? null,
    }));
    existing.prices = [...basePrices, ...listPrices];
    existing.updatedAt = new Date().toISOString();
    return { ...existing, prices: [...existing.prices] };
  }

  async deletePriceSet(id: string): Promise<boolean> {
    return this.sets.delete(id);
  }

  async listPriceLists(): Promise<PriceListDTO[]> {
    return Array.from(this.lists.values());
  }

  async findPriceListById(id: string): Promise<PriceListDTO | null> {
    return this.lists.get(id) ?? null;
  }

  async createPriceList(input: CreatePriceListInput): Promise<PriceListDTO> {
    const id = generateEntityId("plist");
    const now = new Date().toISOString();
    const listPrices: PriceDTO[] = (input.prices ?? []).map((p) => ({
      id: generateEntityId("price"),
      priceSetId: p.priceSetId,
      priceListId: id,
      currencyCode: p.currencyCode.toLowerCase(),
      amount: p.amount,
      minQuantity: p.minQuantity ?? null,
      maxQuantity: p.maxQuantity ?? null,
      rules: p.rules ?? null,
    }));

    // Attach list prices to their price sets as well
    for (const lp of listPrices) {
      const set = this.sets.get(lp.priceSetId);
      if (set) {
        set.prices.push(lp);
      }
    }

    const dto: PriceListDTO = {
      id,
      title: input.title,
      description: input.description ?? null,
      type: input.type ?? "sale",
      status: input.status ?? "active",
      startsAt: input.startsAt ?? null,
      endsAt: input.endsAt ?? null,
      rules: input.rules ?? null,
      prices: listPrices,
      createdAt: now,
      updatedAt: now,
    };
    this.lists.set(id, dto);
    return dto;
  }

  async updatePriceList(
    id: string,
    input: UpdatePriceListInput,
  ): Promise<PriceListDTO | null> {
    const existing = this.lists.get(id);
    if (!existing) return null;
    const updated: PriceListDTO = {
      ...existing,
      title: input.title ?? existing.title,
      description: input.description !== undefined ? input.description : existing.description,
      type: input.type ?? existing.type,
      status: input.status ?? existing.status,
      startsAt: input.startsAt !== undefined ? input.startsAt : existing.startsAt,
      endsAt: input.endsAt !== undefined ? input.endsAt : existing.endsAt,
      rules: input.rules !== undefined ? input.rules : existing.rules,
      updatedAt: new Date().toISOString(),
    };
    this.lists.set(id, updated);
    return updated;
  }

  async addPricesToPriceList(
    priceListId: string,
    entries: Array<PriceInput & { priceSetId: string }>,
  ): Promise<PriceListDTO | null> {
    const list = this.lists.get(priceListId);
    if (!list) return null;
    for (const p of entries) {
      const dto: PriceDTO = {
        id: generateEntityId("price"),
        priceSetId: p.priceSetId,
        priceListId,
        currencyCode: p.currencyCode.toLowerCase(),
        amount: p.amount,
        minQuantity: p.minQuantity ?? null,
        maxQuantity: p.maxQuantity ?? null,
        rules: p.rules ?? null,
      };
      list.prices.push(dto);
      const set = this.sets.get(p.priceSetId);
      if (set) set.prices.push(dto);
    }
    list.updatedAt = new Date().toISOString();
    return { ...list, prices: [...list.prices] };
  }

  async deletePriceList(id: string): Promise<boolean> {
    for (const set of this.sets.values()) {
      set.prices = set.prices.filter((p) => p.priceListId !== id);
    }
    return this.lists.delete(id);
  }

  async findActivePriceLists(now: Date): Promise<PriceListDTO[]> {
    const ts = now.getTime();
    return Array.from(this.lists.values()).filter((pl) => {
      if (pl.status !== "active") return false;
      if (pl.startsAt && new Date(pl.startsAt).getTime() > ts) return false;
      if (pl.endsAt && new Date(pl.endsAt).getTime() < ts) return false;
      return true;
    });
  }
}

export class PostgresPricingRepository implements PricingRepository {
  constructor(private readonly db: NodePgDatabase<Record<string, unknown>>) {}

  private toPriceDTO(row: typeof prices.$inferSelect): PriceDTO {
    return {
      id: row.id,
      priceSetId: row.priceSetId,
      priceListId: row.priceListId ?? null,
      currencyCode: row.currencyCode,
      amount: row.amount,
      minQuantity: row.minQuantity ?? null,
      maxQuantity: row.maxQuantity ?? null,
      rules: row.rules ?? null,
    };
  }

  async createPriceSet(initialPrices: PriceInput[]): Promise<PriceSetDTO> {
    const id = generateEntityId("pset");
    const [setRow] = await this.db.insert(priceSets).values({ id }).returning();

    const insertedPrices: PriceDTO[] = [];
    for (const p of initialPrices) {
      const [row] = await this.db
        .insert(prices)
        .values({
          id: generateEntityId("price"),
          priceSetId: id,
          priceListId: null,
          currencyCode: p.currencyCode.toLowerCase(),
          amount: p.amount,
          minQuantity: p.minQuantity ?? null,
          maxQuantity: p.maxQuantity ?? null,
          rules: p.rules ?? null,
        })
        .returning();
      if (row) insertedPrices.push(this.toPriceDTO(row));
    }

    return {
      id,
      prices: insertedPrices,
      createdAt: setRow!.createdAt.toISOString(),
      updatedAt: setRow!.updatedAt.toISOString(),
    };
  }

  async findPriceSetsByIds(ids: string[]): Promise<PriceSetDTO[]> {
    if (ids.length === 0) return [];
    const [setRows, priceRows] = await Promise.all([
      this.db
        .select()
        .from(priceSets)
        .where(and(inArray(priceSets.id, ids), isNull(priceSets.deletedAt))),
      this.db
        .select()
        .from(prices)
        .where(and(inArray(prices.priceSetId, ids), isNull(prices.deletedAt))),
    ]);

    const bySet = new Map<string, PriceDTO[]>();
    for (const row of priceRows) {
      const list = bySet.get(row.priceSetId) ?? [];
      list.push(this.toPriceDTO(row));
      bySet.set(row.priceSetId, list);
    }

    return setRows.map((s) => ({
      id: s.id,
      prices: bySet.get(s.id) ?? [],
      createdAt: s.createdAt.toISOString(),
      updatedAt: s.updatedAt.toISOString(),
    }));
  }

  async replacePriceSetPrices(
    priceSetId: string,
    nextPrices: PriceInput[],
  ): Promise<PriceSetDTO | null> {
    const [existing] = await this.findPriceSetsByIds([priceSetId]);
    if (!existing) return null;

    await this.db
      .delete(prices)
      .where(and(eq(prices.priceSetId, priceSetId), isNull(prices.priceListId)));

    for (const p of nextPrices) {
      await this.db.insert(prices).values({
        id: generateEntityId("price"),
        priceSetId,
        priceListId: null,
        currencyCode: p.currencyCode.toLowerCase(),
        amount: p.amount,
        minQuantity: p.minQuantity ?? null,
        maxQuantity: p.maxQuantity ?? null,
        rules: p.rules ?? null,
      });
    }

    const [hydrated] = await this.findPriceSetsByIds([priceSetId]);
    return hydrated ?? null;
  }

  async deletePriceSet(id: string): Promise<boolean> {
    const rows = await this.db
      .delete(priceSets)
      .where(eq(priceSets.id, id))
      .returning({ id: priceSets.id });
    return rows.length > 0;
  }

  private async hydratePriceLists(
    rows: Array<typeof priceLists.$inferSelect>,
  ): Promise<PriceListDTO[]> {
    if (rows.length === 0) return [];
    const listIds = rows.map((r) => r.id);
    const priceRows = await this.db
      .select()
      .from(prices)
      .where(and(inArray(prices.priceListId, listIds), isNull(prices.deletedAt)));

    const byList = new Map<string, PriceDTO[]>();
    for (const r of priceRows) {
      if (!r.priceListId) continue;
      const list = byList.get(r.priceListId) ?? [];
      list.push(this.toPriceDTO(r));
      byList.set(r.priceListId, list);
    }

    return rows.map((pl) => ({
      id: pl.id,
      title: pl.title,
      description: pl.description ?? null,
      type: pl.type as PriceListType,
      status: pl.status as PriceListStatus,
      startsAt: pl.startsAt ? pl.startsAt.toISOString() : null,
      endsAt: pl.endsAt ? pl.endsAt.toISOString() : null,
      rules: pl.rules ?? null,
      prices: byList.get(pl.id) ?? [],
      createdAt: pl.createdAt.toISOString(),
      updatedAt: pl.updatedAt.toISOString(),
    }));
  }

  async listPriceLists(): Promise<PriceListDTO[]> {
    const rows = await this.db
      .select()
      .from(priceLists)
      .where(isNull(priceLists.deletedAt));
    return this.hydratePriceLists(rows);
  }

  async findPriceListById(id: string): Promise<PriceListDTO | null> {
    const rows = await this.db
      .select()
      .from(priceLists)
      .where(and(eq(priceLists.id, id), isNull(priceLists.deletedAt)))
      .limit(1);
    const hydrated = await this.hydratePriceLists(rows);
    return hydrated[0] ?? null;
  }

  async createPriceList(input: CreatePriceListInput): Promise<PriceListDTO> {
    const id = generateEntityId("plist");
    const [inserted] = await this.db
      .insert(priceLists)
      .values({
        id,
        title: input.title,
        description: input.description ?? null,
        type: input.type ?? "sale",
        status: input.status ?? "active",
        startsAt: input.startsAt ? new Date(input.startsAt) : null,
        endsAt: input.endsAt ? new Date(input.endsAt) : null,
        rules: input.rules ?? null,
      })
      .returning();

    for (const p of input.prices ?? []) {
      await this.db.insert(prices).values({
        id: generateEntityId("price"),
        priceSetId: p.priceSetId,
        priceListId: id,
        currencyCode: p.currencyCode.toLowerCase(),
        amount: p.amount,
        minQuantity: p.minQuantity ?? null,
        maxQuantity: p.maxQuantity ?? null,
        rules: p.rules ?? null,
      });
    }

    const hydrated = await this.hydratePriceLists(inserted ? [inserted] : []);
    return hydrated[0]!;
  }

  async updatePriceList(
    id: string,
    input: UpdatePriceListInput,
  ): Promise<PriceListDTO | null> {
    const values: Partial<typeof priceLists.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.title !== undefined) values.title = input.title;
    if (input.description !== undefined) values.description = input.description;
    if (input.type !== undefined) values.type = input.type;
    if (input.status !== undefined) values.status = input.status;
    if (input.startsAt !== undefined) {
      values.startsAt = input.startsAt ? new Date(input.startsAt) : null;
    }
    if (input.endsAt !== undefined) {
      values.endsAt = input.endsAt ? new Date(input.endsAt) : null;
    }
    if (input.rules !== undefined) values.rules = input.rules;

    const rows = await this.db
      .update(priceLists)
      .set(values)
      .where(and(eq(priceLists.id, id), isNull(priceLists.deletedAt)))
      .returning();
    const hydrated = await this.hydratePriceLists(rows);
    return hydrated[0] ?? null;
  }

  async addPricesToPriceList(
    priceListId: string,
    entries: Array<PriceInput & { priceSetId: string }>,
  ): Promise<PriceListDTO | null> {
    const existing = await this.findPriceListById(priceListId);
    if (!existing) return null;
    for (const p of entries) {
      await this.db.insert(prices).values({
        id: generateEntityId("price"),
        priceSetId: p.priceSetId,
        priceListId,
        currencyCode: p.currencyCode.toLowerCase(),
        amount: p.amount,
        minQuantity: p.minQuantity ?? null,
        maxQuantity: p.maxQuantity ?? null,
        rules: p.rules ?? null,
      });
    }
    return this.findPriceListById(priceListId);
  }

  async deletePriceList(id: string): Promise<boolean> {
    const rows = await this.db
      .delete(priceLists)
      .where(eq(priceLists.id, id))
      .returning({ id: priceLists.id });
    return rows.length > 0;
  }

  async findActivePriceLists(now: Date): Promise<PriceListDTO[]> {
    const all = await this.listPriceLists();
    const ts = now.getTime();
    return all.filter((pl) => {
      if (pl.status !== "active") return false;
      if (pl.startsAt && new Date(pl.startsAt).getTime() > ts) return false;
      if (pl.endsAt && new Date(pl.endsAt).getTime() < ts) return false;
      return true;
    });
  }
}
