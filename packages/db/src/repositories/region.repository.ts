import { and, eq, inArray, isNull } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type {
  CreateRegionInput,
  CurrencyDTO,
  RegionCountryDTO,
  RegionDTO,
  UpdateRegionInput,
} from "@zay/types";
import { generateEntityId } from "../id.js";
import { currencies, regionCountries, regions } from "../schemas/region.js";
import { SoftDeletableMemoryMap } from "./in-memory-helpers.js";

export interface RegionRepository {
  listCurrencies(): Promise<CurrencyDTO[]>;
  upsertCurrency(currency: CurrencyDTO): Promise<CurrencyDTO>;
  list(): Promise<RegionDTO[]>;
  findById(id: string): Promise<RegionDTO | null>;
  findByIds(ids: string[]): Promise<RegionDTO[]>;
  create(input: Required<Omit<CreateRegionInput, "metadata">> & { metadata?: Record<string, unknown> }): Promise<RegionDTO>;
  update(id: string, input: UpdateRegionInput): Promise<RegionDTO | null>;
  softDelete(id: string): Promise<boolean>;
}

const DEFAULT_CURRENCIES: CurrencyDTO[] = [
  { code: "usd", symbol: "$", symbolNative: "$", name: "US Dollar", decimalDigits: 2 },
  { code: "mmk", symbol: "MMK", symbolNative: "Ks", name: "Myanmar Kyat", decimalDigits: 0 },
  { code: "thb", symbol: "THB", symbolNative: "฿", name: "Thai Baht", decimalDigits: 2 },
];

export class InMemoryRegionRepository implements RegionRepository {
  private readonly currencyMap = new Map<string, CurrencyDTO>();
  private readonly regionMap = new SoftDeletableMemoryMap<RegionDTO>();

  constructor() {
    for (const c of DEFAULT_CURRENCIES) {
      this.currencyMap.set(c.code, c);
    }
  }

  async listCurrencies(): Promise<CurrencyDTO[]> {
    return Array.from(this.currencyMap.values());
  }

  async upsertCurrency(currency: CurrencyDTO): Promise<CurrencyDTO> {
    const normalized = { ...currency, code: currency.code.toLowerCase() };
    this.currencyMap.set(normalized.code, normalized);
    return normalized;
  }

  async list(): Promise<RegionDTO[]> {
    return this.regionMap.values();
  }

  async findById(id: string): Promise<RegionDTO | null> {
    return this.regionMap.get(id) ?? null;
  }

  async findByIds(ids: string[]): Promise<RegionDTO[]> {
    return ids.map((id) => this.regionMap.get(id)).filter((r): r is RegionDTO => Boolean(r));
  }

  async create(
    input: Required<Omit<CreateRegionInput, "metadata">> & {
      metadata?: Record<string, unknown>;
    },
  ): Promise<RegionDTO> {
    const id = generateEntityId("reg");
    const now = new Date().toISOString();
    const currencyCode = input.currencyCode.toLowerCase();
    if (!this.currencyMap.has(currencyCode)) {
      this.currencyMap.set(currencyCode, {
        code: currencyCode,
        symbol: currencyCode.toUpperCase(),
        symbolNative: currencyCode.toUpperCase(),
        name: currencyCode.toUpperCase(),
        decimalDigits: 2,
      });
    }

    const dto: RegionDTO = {
      id,
      name: input.name,
      currencyCode,
      taxInclusive: input.taxInclusive,
      automaticTaxes: input.automaticTaxes,
      paymentProviderIds: [...input.paymentProviderIds],
      fulfillmentProviderIds: [...input.fulfillmentProviderIds],
      countries: input.countries.map((c) => ({
        iso2: c.iso2.toLowerCase(),
        iso3: (c.iso3 ?? `${c.iso2}x`).toLowerCase(),
        name: c.name.toUpperCase(),
        displayName: c.displayName ?? c.name,
        regionId: id,
      })),
      metadata: input.metadata ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.regionMap.set(id, dto);
    return dto;
  }

  async update(id: string, input: UpdateRegionInput): Promise<RegionDTO | null> {
    const existing = this.regionMap.get(id);
    if (!existing) return null;
    const updated: RegionDTO = {
      ...existing,
      name: input.name ?? existing.name,
      currencyCode: input.currencyCode?.toLowerCase() ?? existing.currencyCode,
      taxInclusive: input.taxInclusive ?? existing.taxInclusive,
      automaticTaxes: input.automaticTaxes ?? existing.automaticTaxes,
      paymentProviderIds: input.paymentProviderIds ?? existing.paymentProviderIds,
      fulfillmentProviderIds: input.fulfillmentProviderIds ?? existing.fulfillmentProviderIds,
      metadata: input.metadata !== undefined ? input.metadata : existing.metadata,
      updatedAt: new Date().toISOString(),
    };
    this.regionMap.set(id, updated);
    return updated;
  }

  async softDelete(id: string): Promise<boolean> {
    return this.regionMap.softDelete(id);
  }
}

export class PostgresRegionRepository implements RegionRepository {
  constructor(private readonly db: NodePgDatabase<Record<string, unknown>>) {}

  async listCurrencies(): Promise<CurrencyDTO[]> {
    return this.db.select().from(currencies);
  }

  async upsertCurrency(currency: CurrencyDTO): Promise<CurrencyDTO> {
    const normalized = { ...currency, code: currency.code.toLowerCase() };
    await this.db
      .insert(currencies)
      .values(normalized)
      .onConflictDoUpdate({
        target: currencies.code,
        set: {
          symbol: normalized.symbol,
          symbolNative: normalized.symbolNative,
          name: normalized.name,
          decimalDigits: normalized.decimalDigits,
        },
      });
    return normalized;
  }

  private async hydrateRegions(
    rows: Array<typeof regions.$inferSelect>,
  ): Promise<RegionDTO[]> {
    if (rows.length === 0) return [];
    const regionIds = rows.map((r) => r.id);
    const countryRows = await this.db
      .select()
      .from(regionCountries)
      .where(inArray(regionCountries.regionId, regionIds));

    const countriesByRegion = new Map<string, RegionCountryDTO[]>();
    for (const c of countryRows) {
      if (!c.regionId) continue;
      const list = countriesByRegion.get(c.regionId) ?? [];
      list.push(c);
      countriesByRegion.set(c.regionId, list);
    }

    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      currencyCode: r.currencyCode,
      taxInclusive: r.taxInclusive,
      automaticTaxes: r.automaticTaxes,
      paymentProviderIds: r.paymentProviderIds,
      fulfillmentProviderIds: r.fulfillmentProviderIds,
      countries: countriesByRegion.get(r.id) ?? [],
      metadata: r.metadata ?? null,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));
  }

  async list(): Promise<RegionDTO[]> {
    const rows = await this.db
      .select()
      .from(regions)
      .where(isNull(regions.deletedAt));
    return this.hydrateRegions(rows);
  }

  async findById(id: string): Promise<RegionDTO | null> {
    const rows = await this.db
      .select()
      .from(regions)
      .where(and(eq(regions.id, id), isNull(regions.deletedAt)))
      .limit(1);
    const hydrated = await this.hydrateRegions(rows);
    return hydrated[0] ?? null;
  }

  async findByIds(ids: string[]): Promise<RegionDTO[]> {
    if (ids.length === 0) return [];
    const rows = await this.db
      .select()
      .from(regions)
      .where(and(inArray(regions.id, ids), isNull(regions.deletedAt)));
    return this.hydrateRegions(rows);
  }

  async create(
    input: Required<Omit<CreateRegionInput, "metadata">> & {
      metadata?: Record<string, unknown>;
    },
  ): Promise<RegionDTO> {
    const currencyCode = input.currencyCode.toLowerCase();
    await this.db
      .insert(currencies)
      .values({
        code: currencyCode,
        symbol: currencyCode.toUpperCase(),
        symbolNative: currencyCode.toUpperCase(),
        name: currencyCode.toUpperCase(),
        decimalDigits: 2,
      })
      .onConflictDoNothing();

    const id = generateEntityId("reg");
    const [inserted] = await this.db
      .insert(regions)
      .values({
        id,
        name: input.name,
        currencyCode,
        taxInclusive: input.taxInclusive,
        automaticTaxes: input.automaticTaxes,
        paymentProviderIds: input.paymentProviderIds,
        fulfillmentProviderIds: input.fulfillmentProviderIds,
        metadata: input.metadata ?? null,
      })
      .returning();

    for (const c of input.countries) {
      await this.db
        .insert(regionCountries)
        .values({
          iso2: c.iso2.toLowerCase(),
          iso3: (c.iso3 ?? `${c.iso2}x`).toLowerCase(),
          name: c.name.toUpperCase(),
          displayName: c.displayName ?? c.name,
          regionId: id,
        })
        .onConflictDoUpdate({
          target: regionCountries.iso2,
          set: { regionId: id },
        });
    }

    const hydrated = await this.hydrateRegions(inserted ? [inserted] : []);
    return hydrated[0]!;
  }

  async update(id: string, input: UpdateRegionInput): Promise<RegionDTO | null> {
    const updateValues: Partial<typeof regions.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.name !== undefined) updateValues.name = input.name;
    if (input.currencyCode !== undefined) {
      updateValues.currencyCode = input.currencyCode.toLowerCase();
    }
    if (input.taxInclusive !== undefined) updateValues.taxInclusive = input.taxInclusive;
    if (input.automaticTaxes !== undefined) updateValues.automaticTaxes = input.automaticTaxes;
    if (input.paymentProviderIds !== undefined) {
      updateValues.paymentProviderIds = input.paymentProviderIds;
    }
    if (input.fulfillmentProviderIds !== undefined) {
      updateValues.fulfillmentProviderIds = input.fulfillmentProviderIds;
    }
    if (input.metadata !== undefined) updateValues.metadata = input.metadata;

    const rows = await this.db
      .update(regions)
      .set(updateValues)
      .where(and(eq(regions.id, id), isNull(regions.deletedAt)))
      .returning();

    const hydrated = await this.hydrateRegions(rows);
    return hydrated[0] ?? null;
  }

  async softDelete(id: string): Promise<boolean> {
    const rows = await this.db
      .update(regions)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(regions.id, id), isNull(regions.deletedAt)))
      .returning({ id: regions.id });
    return rows.length > 0;
  }
}
