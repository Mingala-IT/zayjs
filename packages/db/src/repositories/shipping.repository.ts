import { desc, eq, inArray } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type {
  CreateFulfillmentSetInput,
  CreateServiceZoneInput,
  CreateShippingOptionInput,
  CreateShippingProfileInput,
  FulfillmentSetDTO,
  FulfillmentSetType,
  ServiceZoneDTO,
  ShippingOptionDTO,
  ShippingOptionPriceType,
  ShippingProfileDTO,
  ShippingProfileType,
  UpdateShippingOptionInput,
} from "@zay/types";
import { generateEntityId } from "../id.js";
import {
  fulfillmentSets,
  serviceZones,
  shippingOptions,
  shippingProfiles,
} from "../schemas/fulfillment.js";

export interface ShippingOptionQuery {
  currencyCode?: string;
  countryCode?: string;
  subtotal?: number;
  isReturn?: boolean;
}

export interface ShippingRepository {
  listProfiles(): Promise<ShippingProfileDTO[]>;
  createProfile(input: CreateShippingProfileInput): Promise<ShippingProfileDTO>;
  deleteProfile(id: string): Promise<boolean>;

  listFulfillmentSets(): Promise<FulfillmentSetDTO[]>;
  findFulfillmentSetsByIds(ids: string[]): Promise<FulfillmentSetDTO[]>;
  createFulfillmentSet(input: CreateFulfillmentSetInput): Promise<FulfillmentSetDTO>;
  deleteFulfillmentSet(id: string): Promise<boolean>;

  createServiceZone(
    fulfillmentSetId: string,
    input: CreateServiceZoneInput,
  ): Promise<ServiceZoneDTO>;
  deleteServiceZone(id: string): Promise<boolean>;

  listShippingOptions(query?: ShippingOptionQuery): Promise<ShippingOptionDTO[]>;
  findShippingOptionById(id: string): Promise<ShippingOptionDTO | null>;
  createShippingOption(input: CreateShippingOptionInput): Promise<ShippingOptionDTO>;
  updateShippingOption(
    id: string,
    input: UpdateShippingOptionInput,
  ): Promise<ShippingOptionDTO | null>;
  deleteShippingOption(id: string): Promise<boolean>;
}

export class InMemoryShippingRepository implements ShippingRepository {
  private readonly profiles = new Map<string, ShippingProfileDTO>();
  private readonly fsets = new Map<string, Omit<FulfillmentSetDTO, "serviceZones">>();
  private readonly zones = new Map<string, Omit<ServiceZoneDTO, "shippingOptions">>();
  private readonly options = new Map<string, ShippingOptionDTO>();

  private hydrateSet(base: Omit<FulfillmentSetDTO, "serviceZones">): FulfillmentSetDTO {
    const zones = Array.from(this.zones.values())
      .filter((z) => z.fulfillmentSetId === base.id)
      .map((z) => ({
        ...z,
        shippingOptions: Array.from(this.options.values()).filter(
          (o) => o.serviceZoneId === z.id,
        ),
      }));
    return { ...base, serviceZones: zones };
  }

  async listProfiles(): Promise<ShippingProfileDTO[]> {
    return Array.from(this.profiles.values());
  }

  async createProfile(input: CreateShippingProfileInput): Promise<ShippingProfileDTO> {
    const dto: ShippingProfileDTO = {
      id: generateEntityId("sp"),
      name: input.name,
      type: input.type ?? "custom",
      createdAt: new Date().toISOString(),
    };
    this.profiles.set(dto.id, dto);
    return dto;
  }

  async deleteProfile(id: string): Promise<boolean> {
    return this.profiles.delete(id);
  }

  async listFulfillmentSets(): Promise<FulfillmentSetDTO[]> {
    return Array.from(this.fsets.values()).map((s) => this.hydrateSet(s));
  }

  async findFulfillmentSetsByIds(ids: string[]): Promise<FulfillmentSetDTO[]> {
    return ids
      .map((id) => this.fsets.get(id))
      .filter((s): s is Omit<FulfillmentSetDTO, "serviceZones"> => Boolean(s))
      .map((s) => this.hydrateSet(s));
  }

  async createFulfillmentSet(
    input: CreateFulfillmentSetInput,
  ): Promise<FulfillmentSetDTO> {
    const base: Omit<FulfillmentSetDTO, "serviceZones"> = {
      id: generateEntityId("fset"),
      name: input.name,
      type: input.type ?? "shipping",
      createdAt: new Date().toISOString(),
    };
    this.fsets.set(base.id, base);
    return this.hydrateSet(base);
  }

  async deleteFulfillmentSet(id: string): Promise<boolean> {
    const deleted = this.fsets.delete(id);
    if (deleted) {
      for (const [zId, z] of this.zones.entries()) {
        if (z.fulfillmentSetId === id) {
          this.zones.delete(zId);
          for (const [oId, o] of this.options.entries()) {
            if (o.serviceZoneId === zId) this.options.delete(oId);
          }
        }
      }
    }
    return deleted;
  }

  async createServiceZone(
    fulfillmentSetId: string,
    input: CreateServiceZoneInput,
  ): Promise<ServiceZoneDTO> {
    const zone: Omit<ServiceZoneDTO, "shippingOptions"> = {
      id: generateEntityId("serzo"),
      fulfillmentSetId,
      name: input.name,
      geoZones: input.geoZones.map((g) => ({
        type: g.type ?? "country",
        countryCode: g.countryCode.toLowerCase(),
        provinceCode: g.provinceCode ?? null,
      })),
      createdAt: new Date().toISOString(),
    };
    this.zones.set(zone.id, zone);
    return { ...zone, shippingOptions: [] };
  }

  async deleteServiceZone(id: string): Promise<boolean> {
    const deleted = this.zones.delete(id);
    if (deleted) {
      for (const [oId, o] of this.options.entries()) {
        if (o.serviceZoneId === id) this.options.delete(oId);
      }
    }
    return deleted;
  }

  async listShippingOptions(
    query?: ShippingOptionQuery,
  ): Promise<ShippingOptionDTO[]> {
    let list = Array.from(this.options.values());
    if (query?.currencyCode) {
      const cc = query.currencyCode.toLowerCase();
      list = list.filter((o) => o.currencyCode === cc);
    }
    if (query?.isReturn !== undefined) {
      list = list.filter((o) => o.isReturn === query.isReturn);
    }
    if (query?.countryCode) {
      const country = query.countryCode.toLowerCase();
      list = list.filter((o) => {
        const zone = this.zones.get(o.serviceZoneId);
        return zone?.geoZones.some((g) => g.countryCode === country) ?? false;
      });
    }
    if (query?.subtotal !== undefined) {
      const sub = query.subtotal;
      list = list.filter(
        (o) =>
          (o.minSubtotal === null || sub >= o.minSubtotal) &&
          (o.maxSubtotal === null || sub <= o.maxSubtotal),
      );
    }
    return list;
  }

  async findShippingOptionById(id: string): Promise<ShippingOptionDTO | null> {
    return this.options.get(id) ?? null;
  }

  async createShippingOption(
    input: CreateShippingOptionInput,
  ): Promise<ShippingOptionDTO> {
    const dto: ShippingOptionDTO = {
      id: generateEntityId("so"),
      serviceZoneId: input.serviceZoneId,
      shippingProfileId: input.shippingProfileId ?? null,
      providerId: input.providerId ?? "flat-rate",
      name: input.name,
      priceType: input.priceType ?? "flat",
      amount: input.amount,
      currencyCode: input.currencyCode.toLowerCase(),
      minSubtotal: input.minSubtotal ?? null,
      maxSubtotal: input.maxSubtotal ?? null,
      isReturn: input.isReturn ?? false,
      createdAt: new Date().toISOString(),
    };
    this.options.set(dto.id, dto);
    return dto;
  }

  async updateShippingOption(
    id: string,
    input: UpdateShippingOptionInput,
  ): Promise<ShippingOptionDTO | null> {
    const existing = this.options.get(id);
    if (!existing) return null;
    const updated: ShippingOptionDTO = {
      ...existing,
      name: input.name ?? existing.name,
      providerId: input.providerId ?? existing.providerId,
      shippingProfileId:
        input.shippingProfileId !== undefined
          ? input.shippingProfileId
          : existing.shippingProfileId,
      priceType: input.priceType ?? existing.priceType,
      amount: input.amount ?? existing.amount,
      currencyCode: input.currencyCode?.toLowerCase() ?? existing.currencyCode,
      minSubtotal:
        input.minSubtotal !== undefined ? input.minSubtotal : existing.minSubtotal,
      maxSubtotal:
        input.maxSubtotal !== undefined ? input.maxSubtotal : existing.maxSubtotal,
      isReturn: input.isReturn ?? existing.isReturn,
    };
    this.options.set(id, updated);
    return updated;
  }

  async deleteShippingOption(id: string): Promise<boolean> {
    return this.options.delete(id);
  }
}

export class PostgresShippingRepository implements ShippingRepository {
  constructor(private readonly db: NodePgDatabase<Record<string, unknown>>) {}

  private toOptionDTO(row: typeof shippingOptions.$inferSelect): ShippingOptionDTO {
    return {
      id: row.id,
      serviceZoneId: row.serviceZoneId,
      shippingProfileId: row.shippingProfileId ?? null,
      providerId: row.providerId,
      name: row.name,
      priceType: row.priceType as ShippingOptionPriceType,
      amount: row.amount,
      currencyCode: row.currencyCode,
      minSubtotal: row.minSubtotal ?? null,
      maxSubtotal: row.maxSubtotal ?? null,
      isReturn: row.isReturn,
      createdAt: row.createdAt.toISOString(),
    };
  }

  private async hydrateSets(
    setRows: Array<typeof fulfillmentSets.$inferSelect>,
  ): Promise<FulfillmentSetDTO[]> {
    if (setRows.length === 0) return [];
    const setIds = setRows.map((s) => s.id);
    const zoneRows = await this.db
      .select()
      .from(serviceZones)
      .where(inArray(serviceZones.fulfillmentSetId, setIds));

    const zoneIds = zoneRows.map((z) => z.id);
    const optRows =
      zoneIds.length > 0
        ? await this.db
            .select()
            .from(shippingOptions)
            .where(inArray(shippingOptions.serviceZoneId, zoneIds))
        : [];

    const optsByZone = new Map<string, ShippingOptionDTO[]>();
    for (const o of optRows) {
      const list = optsByZone.get(o.serviceZoneId) ?? [];
      list.push(this.toOptionDTO(o));
      optsByZone.set(o.serviceZoneId, list);
    }

    const zonesBySet = new Map<string, ServiceZoneDTO[]>();
    for (const z of zoneRows) {
      const list = zonesBySet.get(z.fulfillmentSetId) ?? [];
      list.push({
        id: z.id,
        fulfillmentSetId: z.fulfillmentSetId,
        name: z.name,
        geoZones: z.geoZones ?? [],
        shippingOptions: optsByZone.get(z.id) ?? [],
        createdAt: z.createdAt.toISOString(),
      });
      zonesBySet.set(z.fulfillmentSetId, list);
    }

    return setRows.map((s) => ({
      id: s.id,
      name: s.name,
      type: s.type as FulfillmentSetType,
      serviceZones: zonesBySet.get(s.id) ?? [],
      createdAt: s.createdAt.toISOString(),
    }));
  }

  async listProfiles(): Promise<ShippingProfileDTO[]> {
    const rows = await this.db
      .select()
      .from(shippingProfiles)
      .orderBy(desc(shippingProfiles.createdAt));
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      type: r.type as ShippingProfileType,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async createProfile(input: CreateShippingProfileInput): Promise<ShippingProfileDTO> {
    const [row] = await this.db
      .insert(shippingProfiles)
      .values({
        id: generateEntityId("sp"),
        name: input.name,
        type: input.type ?? "custom",
      })
      .returning();
    return {
      id: row!.id,
      name: row!.name,
      type: row!.type as ShippingProfileType,
      createdAt: row!.createdAt.toISOString(),
    };
  }

  async deleteProfile(id: string): Promise<boolean> {
    const rows = await this.db
      .delete(shippingProfiles)
      .where(eq(shippingProfiles.id, id))
      .returning({ id: shippingProfiles.id });
    return rows.length > 0;
  }

  async listFulfillmentSets(): Promise<FulfillmentSetDTO[]> {
    const rows = await this.db
      .select()
      .from(fulfillmentSets)
      .orderBy(desc(fulfillmentSets.createdAt));
    return this.hydrateSets(rows);
  }

  async findFulfillmentSetsByIds(ids: string[]): Promise<FulfillmentSetDTO[]> {
    if (ids.length === 0) return [];
    const rows = await this.db
      .select()
      .from(fulfillmentSets)
      .where(inArray(fulfillmentSets.id, ids));
    return this.hydrateSets(rows);
  }

  async createFulfillmentSet(
    input: CreateFulfillmentSetInput,
  ): Promise<FulfillmentSetDTO> {
    const [row] = await this.db
      .insert(fulfillmentSets)
      .values({
        id: generateEntityId("fset"),
        name: input.name,
        type: input.type ?? "shipping",
      })
      .returning();
    const [hydrated] = await this.hydrateSets([row!]);
    return hydrated!;
  }

  async deleteFulfillmentSet(id: string): Promise<boolean> {
    const rows = await this.db
      .delete(fulfillmentSets)
      .where(eq(fulfillmentSets.id, id))
      .returning({ id: fulfillmentSets.id });
    return rows.length > 0;
  }

  async createServiceZone(
    fulfillmentSetId: string,
    input: CreateServiceZoneInput,
  ): Promise<ServiceZoneDTO> {
    const [row] = await this.db
      .insert(serviceZones)
      .values({
        id: generateEntityId("serzo"),
        fulfillmentSetId,
        name: input.name,
        geoZones: input.geoZones.map((g) => ({
          type: g.type ?? "country",
          countryCode: g.countryCode.toLowerCase(),
          provinceCode: g.provinceCode ?? null,
        })),
      })
      .returning();
    return {
      id: row!.id,
      fulfillmentSetId: row!.fulfillmentSetId,
      name: row!.name,
      geoZones: row!.geoZones ?? [],
      shippingOptions: [],
      createdAt: row!.createdAt.toISOString(),
    };
  }

  async deleteServiceZone(id: string): Promise<boolean> {
    const rows = await this.db
      .delete(serviceZones)
      .where(eq(serviceZones.id, id))
      .returning({ id: serviceZones.id });
    return rows.length > 0;
  }

  async listShippingOptions(
    query?: ShippingOptionQuery,
  ): Promise<ShippingOptionDTO[]> {
    const rows = await this.db
      .select()
      .from(shippingOptions)
      .orderBy(desc(shippingOptions.createdAt));

    let list = rows.map((r) => this.toOptionDTO(r));
    if (query?.currencyCode) {
      const cc = query.currencyCode.toLowerCase();
      list = list.filter((o) => o.currencyCode === cc);
    }
    if (query?.isReturn !== undefined) {
      list = list.filter((o) => o.isReturn === query.isReturn);
    }
    if (query?.countryCode && list.length > 0) {
      const country = query.countryCode.toLowerCase();
      const zoneIds = Array.from(new Set(list.map((o) => o.serviceZoneId)));
      const zoneRows = await this.db
        .select()
        .from(serviceZones)
        .where(inArray(serviceZones.id, zoneIds));
      const matchingZoneIds = new Set(
        zoneRows
          .filter((z) =>
            (z.geoZones ?? []).some((g) => g.countryCode.toLowerCase() === country),
          )
          .map((z) => z.id),
      );
      list = list.filter((o) => matchingZoneIds.has(o.serviceZoneId));
    }
    if (query?.subtotal !== undefined) {
      const sub = query.subtotal;
      list = list.filter(
        (o) =>
          (o.minSubtotal === null || sub >= o.minSubtotal) &&
          (o.maxSubtotal === null || sub <= o.maxSubtotal),
      );
    }
    return list;
  }

  async findShippingOptionById(id: string): Promise<ShippingOptionDTO | null> {
    const [row] = await this.db
      .select()
      .from(shippingOptions)
      .where(eq(shippingOptions.id, id))
      .limit(1);
    return row ? this.toOptionDTO(row) : null;
  }

  async createShippingOption(
    input: CreateShippingOptionInput,
  ): Promise<ShippingOptionDTO> {
    const [row] = await this.db
      .insert(shippingOptions)
      .values({
        id: generateEntityId("so"),
        serviceZoneId: input.serviceZoneId,
        shippingProfileId: input.shippingProfileId ?? null,
        providerId: input.providerId ?? "flat-rate",
        name: input.name,
        priceType: input.priceType ?? "flat",
        amount: input.amount,
        currencyCode: input.currencyCode.toLowerCase(),
        minSubtotal: input.minSubtotal ?? null,
        maxSubtotal: input.maxSubtotal ?? null,
        isReturn: input.isReturn ?? false,
      })
      .returning();
    return this.toOptionDTO(row!);
  }

  async updateShippingOption(
    id: string,
    input: UpdateShippingOptionInput,
  ): Promise<ShippingOptionDTO | null> {
    const [row] = await this.db
      .update(shippingOptions)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.providerId !== undefined ? { providerId: input.providerId } : {}),
        ...(input.shippingProfileId !== undefined
          ? { shippingProfileId: input.shippingProfileId }
          : {}),
        ...(input.priceType !== undefined ? { priceType: input.priceType } : {}),
        ...(input.amount !== undefined ? { amount: input.amount } : {}),
        ...(input.currencyCode !== undefined
          ? { currencyCode: input.currencyCode.toLowerCase() }
          : {}),
        ...(input.minSubtotal !== undefined ? { minSubtotal: input.minSubtotal } : {}),
        ...(input.maxSubtotal !== undefined ? { maxSubtotal: input.maxSubtotal } : {}),
        ...(input.isReturn !== undefined ? { isReturn: input.isReturn } : {}),
      })
      .where(eq(shippingOptions.id, id))
      .returning();
    return row ? this.toOptionDTO(row) : null;
  }

  async deleteShippingOption(id: string): Promise<boolean> {
    const rows = await this.db
      .delete(shippingOptions)
      .where(eq(shippingOptions.id, id))
      .returning({ id: shippingOptions.id });
    return rows.length > 0;
  }
}
