import { and, eq, isNull } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type {
  CartDTO,
  CartLineItemDTO,
  CartShippingMethodDTO,
  CheckoutAddressDTO,
  UpdateCartInput,
} from "@zay/types";
import { generateEntityId } from "../id.js";
import { cartLineItems, carts, cartShippingMethods } from "../schemas/cart.js";

export type RawCartRecord = Omit<
  CartDTO,
  "subtotal" | "discountTotal" | "shippingTotal" | "taxTotal" | "total"
>;

export interface CreateRawCartInput {
  regionId: string;
  currencyCode: string;
  salesChannelId?: string | null;
  customerId?: string | null;
  email?: string | null;
  metadata?: Record<string, unknown>;
}

export interface AddRawLineItemInput {
  productId: string;
  variantId: string;
  title: string;
  variantTitle?: string | null;
  sku?: string | null;
  unitPrice: number;
  quantity: number;
  metadata?: Record<string, unknown>;
}

export interface CartRepository {
  findById(id: string): Promise<RawCartRecord | null>;
  create(input: CreateRawCartInput): Promise<RawCartRecord>;
  update(id: string, input: UpdateCartInput): Promise<RawCartRecord | null>;
  setPromoCodes(id: string, promoCodes: string[]): Promise<RawCartRecord | null>;
  markCompleted(id: string, completedAt: Date | null): Promise<RawCartRecord | null>;
  addLineItem(cartId: string, input: AddRawLineItemInput): Promise<CartLineItemDTO>;
  updateLineItem(cartId: string, lineId: string, quantity: number): Promise<CartLineItemDTO | null>;
  deleteLineItem(cartId: string, lineId: string): Promise<boolean>;
  setShippingMethod(
    cartId: string,
    input: { providerId: string; name: string; amount: number },
  ): Promise<CartShippingMethodDTO>;
}

function toLineItemDTO(row: typeof cartLineItems.$inferSelect): CartLineItemDTO {
  return {
    id: row.id,
    cartId: row.cartId,
    productId: row.productId,
    variantId: row.variantId,
    title: row.title,
    variantTitle: row.variantTitle ?? null,
    sku: row.sku ?? null,
    unitPrice: row.unitPrice,
    quantity: row.quantity,
    subtotal: row.unitPrice * row.quantity,
    metadata: row.metadata ?? null,
  };
}

export class InMemoryCartRepository implements CartRepository {
  private readonly cartMap = new Map<string, Omit<RawCartRecord, "items" | "shippingMethods">>();
  private readonly lineMap = new Map<string, CartLineItemDTO>();
  private readonly shippingMap = new Map<string, CartShippingMethodDTO>();

  private hydrate(base: Omit<RawCartRecord, "items" | "shippingMethods">): RawCartRecord {
    const items = Array.from(this.lineMap.values())
      .filter((i) => i.cartId === base.id)
      .map((i) => ({ ...i, subtotal: i.unitPrice * i.quantity }));
    const shippingMethods = Array.from(this.shippingMap.values()).filter(
      (s) => s.cartId === base.id,
    );
    return { ...base, promoCodes: [...base.promoCodes], items, shippingMethods };
  }

  async findById(id: string): Promise<RawCartRecord | null> {
    const base = this.cartMap.get(id);
    return base ? this.hydrate(base) : null;
  }

  async create(input: CreateRawCartInput): Promise<RawCartRecord> {
    const id = generateEntityId("cart");
    const now = new Date().toISOString();
    const base: Omit<RawCartRecord, "items" | "shippingMethods"> = {
      id,
      regionId: input.regionId,
      salesChannelId: input.salesChannelId ?? null,
      customerId: input.customerId ?? null,
      email: input.email ?? null,
      currencyCode: input.currencyCode.toLowerCase(),
      shippingAddress: null,
      billingAddress: null,
      promoCodes: [],
      completedAt: null,
      metadata: input.metadata ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.cartMap.set(id, base);
    return this.hydrate(base);
  }

  async update(id: string, input: UpdateCartInput): Promise<RawCartRecord | null> {
    const existing = this.cartMap.get(id);
    if (!existing) return null;
    const updated: Omit<RawCartRecord, "items" | "shippingMethods"> = {
      ...existing,
      email: input.email !== undefined ? input.email : existing.email,
      customerId: input.customerId !== undefined ? input.customerId : existing.customerId,
      shippingAddress:
        input.shippingAddress !== undefined
          ? (input.shippingAddress as CheckoutAddressDTO | null)
          : existing.shippingAddress,
      billingAddress:
        input.billingAddress !== undefined
          ? (input.billingAddress as CheckoutAddressDTO | null)
          : existing.billingAddress,
      metadata: input.metadata !== undefined ? input.metadata : existing.metadata,
      updatedAt: new Date().toISOString(),
    };
    this.cartMap.set(id, updated);
    return this.hydrate(updated);
  }

  async setPromoCodes(id: string, promoCodes: string[]): Promise<RawCartRecord | null> {
    const existing = this.cartMap.get(id);
    if (!existing) return null;
    existing.promoCodes = Array.from(new Set(promoCodes.map((c) => c.toUpperCase())));
    existing.updatedAt = new Date().toISOString();
    return this.hydrate(existing);
  }

  async markCompleted(id: string, completedAt: Date | null): Promise<RawCartRecord | null> {
    const existing = this.cartMap.get(id);
    if (!existing) return null;
    existing.completedAt = completedAt ? completedAt.toISOString() : null;
    existing.updatedAt = new Date().toISOString();
    return this.hydrate(existing);
  }

  async addLineItem(cartId: string, input: AddRawLineItemInput): Promise<CartLineItemDTO> {
    const existing = Array.from(this.lineMap.values()).find(
      (i) => i.cartId === cartId && i.variantId === input.variantId,
    );
    if (existing) {
      existing.quantity += input.quantity;
      existing.unitPrice = input.unitPrice;
      existing.subtotal = existing.unitPrice * existing.quantity;
      return { ...existing };
    }

    const dto: CartLineItemDTO = {
      id: generateEntityId("cali"),
      cartId,
      productId: input.productId,
      variantId: input.variantId,
      title: input.title,
      variantTitle: input.variantTitle ?? null,
      sku: input.sku ?? null,
      unitPrice: input.unitPrice,
      quantity: input.quantity,
      subtotal: input.unitPrice * input.quantity,
      metadata: input.metadata ?? null,
    };
    this.lineMap.set(dto.id, dto);
    return { ...dto };
  }

  async updateLineItem(
    cartId: string,
    lineId: string,
    quantity: number,
  ): Promise<CartLineItemDTO | null> {
    const item = this.lineMap.get(lineId);
    if (!item || item.cartId !== cartId) return null;
    item.quantity = quantity;
    item.subtotal = item.unitPrice * item.quantity;
    return { ...item };
  }

  async deleteLineItem(cartId: string, lineId: string): Promise<boolean> {
    const item = this.lineMap.get(lineId);
    if (!item || item.cartId !== cartId) return false;
    return this.lineMap.delete(lineId);
  }

  async setShippingMethod(
    cartId: string,
    input: { providerId: string; name: string; amount: number },
  ): Promise<CartShippingMethodDTO> {
    for (const [k, s] of this.shippingMap.entries()) {
      if (s.cartId === cartId) this.shippingMap.delete(k);
    }
    const dto: CartShippingMethodDTO = {
      id: generateEntityId("csm"),
      cartId,
      providerId: input.providerId,
      name: input.name,
      amount: input.amount,
    };
    this.shippingMap.set(dto.id, dto);
    return dto;
  }
}

export class PostgresCartRepository implements CartRepository {
  constructor(private readonly db: NodePgDatabase<Record<string, unknown>>) {}

  private async hydrate(row: typeof carts.$inferSelect): Promise<RawCartRecord> {
    const [items, shippingRows] = await Promise.all([
      this.db.select().from(cartLineItems).where(eq(cartLineItems.cartId, row.id)),
      this.db
        .select()
        .from(cartShippingMethods)
        .where(eq(cartShippingMethods.cartId, row.id)),
    ]);

    return {
      id: row.id,
      regionId: row.regionId,
      salesChannelId: row.salesChannelId ?? null,
      customerId: row.customerId ?? null,
      email: row.email ?? null,
      currencyCode: row.currencyCode,
      shippingAddress: row.shippingAddress ?? null,
      billingAddress: row.billingAddress ?? null,
      promoCodes: row.promoCodes ?? [],
      items: items.map(toLineItemDTO),
      shippingMethods: shippingRows.map((s) => ({
        id: s.id,
        cartId: s.cartId,
        providerId: s.providerId,
        name: s.name,
        amount: s.amount,
      })),
      completedAt: row.completedAt ? row.completedAt.toISOString() : null,
      metadata: row.metadata ?? null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async findById(id: string): Promise<RawCartRecord | null> {
    const rows = await this.db
      .select()
      .from(carts)
      .where(and(eq(carts.id, id), isNull(carts.deletedAt)))
      .limit(1);
    return rows[0] ? this.hydrate(rows[0]) : null;
  }

  async create(input: CreateRawCartInput): Promise<RawCartRecord> {
    const id = generateEntityId("cart");
    const [inserted] = await this.db
      .insert(carts)
      .values({
        id,
        regionId: input.regionId,
        salesChannelId: input.salesChannelId ?? null,
        customerId: input.customerId ?? null,
        email: input.email ?? null,
        currencyCode: input.currencyCode.toLowerCase(),
        metadata: input.metadata ?? null,
      })
      .returning();
    return this.hydrate(inserted!);
  }

  async update(id: string, input: UpdateCartInput): Promise<RawCartRecord | null> {
    const values: Partial<typeof carts.$inferInsert> = { updatedAt: new Date() };
    if (input.email !== undefined) values.email = input.email;
    if (input.customerId !== undefined) values.customerId = input.customerId;
    if (input.shippingAddress !== undefined) {
      values.shippingAddress = input.shippingAddress as CheckoutAddressDTO | null;
    }
    if (input.billingAddress !== undefined) {
      values.billingAddress = input.billingAddress as CheckoutAddressDTO | null;
    }
    if (input.metadata !== undefined) values.metadata = input.metadata;

    const rows = await this.db
      .update(carts)
      .set(values)
      .where(and(eq(carts.id, id), isNull(carts.deletedAt)))
      .returning();
    return rows[0] ? this.hydrate(rows[0]) : null;
  }

  async setPromoCodes(id: string, promoCodes: string[]): Promise<RawCartRecord | null> {
    const unique = Array.from(new Set(promoCodes.map((c) => c.toUpperCase())));
    const rows = await this.db
      .update(carts)
      .set({ promoCodes: unique, updatedAt: new Date() })
      .where(and(eq(carts.id, id), isNull(carts.deletedAt)))
      .returning();
    return rows[0] ? this.hydrate(rows[0]) : null;
  }

  async markCompleted(id: string, completedAt: Date | null): Promise<RawCartRecord | null> {
    const rows = await this.db
      .update(carts)
      .set({ completedAt, updatedAt: new Date() })
      .where(and(eq(carts.id, id), isNull(carts.deletedAt)))
      .returning();
    return rows[0] ? this.hydrate(rows[0]) : null;
  }

  async addLineItem(cartId: string, input: AddRawLineItemInput): Promise<CartLineItemDTO> {
    const existing = await this.db
      .select()
      .from(cartLineItems)
      .where(
        and(eq(cartLineItems.cartId, cartId), eq(cartLineItems.variantId, input.variantId)),
      )
      .limit(1);

    if (existing[0]) {
      const [updated] = await this.db
        .update(cartLineItems)
        .set({
          quantity: existing[0].quantity + input.quantity,
          unitPrice: input.unitPrice,
          updatedAt: new Date(),
        })
        .where(eq(cartLineItems.id, existing[0].id))
        .returning();
      return toLineItemDTO(updated!);
    }

    const [inserted] = await this.db
      .insert(cartLineItems)
      .values({
        id: generateEntityId("cali"),
        cartId,
        productId: input.productId,
        variantId: input.variantId,
        title: input.title,
        variantTitle: input.variantTitle ?? null,
        sku: input.sku ?? null,
        unitPrice: input.unitPrice,
        quantity: input.quantity,
        metadata: input.metadata ?? null,
      })
      .returning();
    return toLineItemDTO(inserted!);
  }

  async updateLineItem(
    cartId: string,
    lineId: string,
    quantity: number,
  ): Promise<CartLineItemDTO | null> {
    const rows = await this.db
      .update(cartLineItems)
      .set({ quantity, updatedAt: new Date() })
      .where(and(eq(cartLineItems.id, lineId), eq(cartLineItems.cartId, cartId)))
      .returning();
    return rows[0] ? toLineItemDTO(rows[0]) : null;
  }

  async deleteLineItem(cartId: string, lineId: string): Promise<boolean> {
    const rows = await this.db
      .delete(cartLineItems)
      .where(and(eq(cartLineItems.id, lineId), eq(cartLineItems.cartId, cartId)))
      .returning({ id: cartLineItems.id });
    return rows.length > 0;
  }

  async setShippingMethod(
    cartId: string,
    input: { providerId: string; name: string; amount: number },
  ): Promise<CartShippingMethodDTO> {
    await this.db
      .delete(cartShippingMethods)
      .where(eq(cartShippingMethods.cartId, cartId));

    const [inserted] = await this.db
      .insert(cartShippingMethods)
      .values({
        id: generateEntityId("csm"),
        cartId,
        providerId: input.providerId,
        name: input.name,
        amount: input.amount,
      })
      .returning();
    return {
      id: inserted!.id,
      cartId: inserted!.cartId,
      providerId: inserted!.providerId,
      name: inserted!.name,
      amount: inserted!.amount,
    };
  }
}
