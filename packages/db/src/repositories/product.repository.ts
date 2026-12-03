import { and, asc, eq, inArray, isNull, ne } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type {
  CreateProductCategoryInput,
  CreateProductCollectionInput,
  CreateProductInput,
  ProductCategoryDTO,
  ProductCollectionDTO,
  ProductDTO,
  ProductOptionDTO,
  ProductStatus,
  ProductVariantDTO,
  UpdateProductCategoryInput,
  UpdateProductCollectionInput,
  UpdateProductInput,
  UpdateProductVariantInput,
} from "@zay/types";
import { generateEntityId } from "../id.js";
import {
  productCategories,
  productCollections,
  productOptions,
  products,
  productVariants,
} from "../schemas/product.js";
import { SoftDeletableMemoryMap } from "./in-memory-helpers.js";

export interface ProductListFilters {
  status?: ProductStatus;
  ids?: string[];
  handle?: string;
  collectionId?: string;
}

export interface AddVariantRecordInput {
  title: string;
  sku?: string | null;
  barcode?: string | null;
  options?: Record<string, string>;
  manageInventory?: boolean;
  allowBackorder?: boolean;
  variantRank?: number;
  metadata?: Record<string, unknown>;
}

export interface ProductRepository {
  list(filters?: ProductListFilters): Promise<ProductDTO[]>;
  findById(id: string): Promise<ProductDTO | null>;
  findByIds(ids: string[]): Promise<ProductDTO[]>;
  findVariantsByIds(variantIds: string[]): Promise<ProductVariantDTO[]>;
  create(input: CreateProductInput & { handle: string }): Promise<ProductDTO>;
  update(id: string, input: UpdateProductInput): Promise<ProductDTO | null>;
  hardDelete(id: string): Promise<boolean>;
  softDelete(id: string): Promise<boolean>;
  hasHandle(
    kind: "product" | "collection" | "category",
    handle: string,
    excludeId?: string,
  ): Promise<boolean>;
  // Variant CRUD
  addVariant(productId: string, input: AddVariantRecordInput): Promise<ProductVariantDTO>;
  updateVariant(
    productId: string,
    variantId: string,
    input: UpdateProductVariantInput,
  ): Promise<ProductVariantDTO | null>;
  deleteVariant(productId: string, variantId: string): Promise<boolean>;
  // Collections CRUD
  listCollections(): Promise<ProductCollectionDTO[]>;
  createCollection(input: CreateProductCollectionInput & { handle: string }): Promise<ProductCollectionDTO>;
  updateCollection(id: string, input: UpdateProductCollectionInput): Promise<ProductCollectionDTO | null>;
  deleteCollection(id: string): Promise<boolean>;
  // Categories CRUD
  listCategories(): Promise<ProductCategoryDTO[]>;
  createCategory(input: CreateProductCategoryInput & { handle: string }): Promise<ProductCategoryDTO>;
  updateCategory(id: string, input: UpdateProductCategoryInput): Promise<ProductCategoryDTO | null>;
  deleteCategory(id: string): Promise<boolean>;
}

interface StoredProductRecord {
  product: Omit<ProductDTO, "variants">;
  variants: SoftDeletableMemoryMap<ProductVariantDTO>;
}

export class InMemoryProductRepository implements ProductRepository {
  private readonly productsMap = new SoftDeletableMemoryMap<StoredProductRecord>();
  private readonly collectionsMap = new SoftDeletableMemoryMap<ProductCollectionDTO>();
  private readonly categoriesMap = new SoftDeletableMemoryMap<ProductCategoryDTO>();

  private toProductDTO(entry: StoredProductRecord): ProductDTO {
    return {
      ...entry.product,
      options: [...entry.product.options],
      variants: entry.variants.values().map((v) => ({ ...v, options: { ...v.options } })),
    };
  }

  async hasHandle(
    kind: "product" | "collection" | "category",
    handle: string,
    excludeId?: string,
  ): Promise<boolean> {
    if (kind === "product") {
      return this.productsMap
        .allValues()
        .some((p) => p.product.handle === handle && p.product.id !== excludeId);
    }
    if (kind === "collection") {
      return this.collectionsMap
        .allValues()
        .some((c) => c.handle === handle && c.id !== excludeId);
    }
    return this.categoriesMap
      .allValues()
      .some((c) => c.handle === handle && c.id !== excludeId);
  }

  async list(filters?: ProductListFilters): Promise<ProductDTO[]> {
    let items = this.productsMap.values();
    if (filters?.status) items = items.filter((p) => p.product.status === filters.status);
    if (filters?.handle) items = items.filter((p) => p.product.handle === filters.handle);
    if (filters?.collectionId) {
      items = items.filter((p) => p.product.collectionId === filters.collectionId);
    }
    if (filters?.ids) {
      const idSet = new Set(filters.ids);
      items = items.filter((p) => idSet.has(p.product.id));
    }
    return items.map((p) => this.toProductDTO(p));
  }

  async findById(id: string): Promise<ProductDTO | null> {
    const p = this.productsMap.get(id);
    return p ? this.toProductDTO(p) : null;
  }

  async findByIds(ids: string[]): Promise<ProductDTO[]> {
    return this.list({ ids });
  }

  async findVariantsByIds(variantIds: string[]): Promise<ProductVariantDTO[]> {
    const idSet = new Set(variantIds);
    const out: ProductVariantDTO[] = [];
    for (const p of this.productsMap.values()) {
      for (const v of p.variants.values()) {
        if (idSet.has(v.id)) out.push({ ...v, options: { ...v.options } });
      }
    }
    return out;
  }

  async create(input: CreateProductInput & { handle: string }): Promise<ProductDTO> {
    const productId = generateEntityId("prod");
    const now = new Date().toISOString();

    const options: ProductOptionDTO[] = (input.options ?? []).map((opt) => ({
      id: generateEntityId("opt"),
      productId,
      title: opt.title,
      values: [...(opt.values ?? [])],
    }));

    const variantInputs =
      input.variants && input.variants.length > 0
        ? input.variants
        : [{ title: "Default Variant" }];

    const variantStore = new SoftDeletableMemoryMap<ProductVariantDTO>();
    variantInputs.forEach((v, idx) => {
      const variantDto: ProductVariantDTO = {
        id: generateEntityId("var"),
        productId,
        title: v.title,
        sku: v.sku ?? null,
        barcode: v.barcode ?? null,
        options: { ...(v.options ?? {}) },
        manageInventory: v.manageInventory ?? true,
        allowBackorder: v.allowBackorder ?? false,
        variantRank: v.variantRank ?? idx,
        metadata: v.metadata ?? null,
      };
      variantStore.set(variantDto.id, variantDto);
    });

    const record: StoredProductRecord = {
      product: {
        id: productId,
        title: input.title,
        subtitle: input.subtitle ?? null,
        handle: input.handle,
        description: input.description ?? null,
        status: input.status ?? "draft",
        thumbnail: input.thumbnail ?? null,
        collectionId: input.collectionId ?? null,
        options,
        metadata: input.metadata ?? null,
        createdAt: now,
        updatedAt: now,
      },
      variants: variantStore,
    };

    this.productsMap.set(productId, record);
    return this.toProductDTO(record);
  }

  async update(id: string, input: UpdateProductInput): Promise<ProductDTO | null> {
    const existing = this.productsMap.get(id);
    if (!existing) return null;
    const updatedProduct: Omit<ProductDTO, "variants"> = {
      ...existing.product,
      title: input.title ?? existing.product.title,
      subtitle: input.subtitle !== undefined ? input.subtitle : existing.product.subtitle,
      handle: input.handle ?? existing.product.handle,
      description:
        input.description !== undefined ? input.description : existing.product.description,
      status: input.status ?? existing.product.status,
      thumbnail: input.thumbnail !== undefined ? input.thumbnail : existing.product.thumbnail,
      collectionId:
        input.collectionId !== undefined ? input.collectionId : existing.product.collectionId,
      metadata: input.metadata !== undefined ? input.metadata : existing.product.metadata,
      updatedAt: new Date().toISOString(),
    };
    const nextRecord: StoredProductRecord = {
      product: updatedProduct,
      variants: existing.variants,
    };
    this.productsMap.set(id, nextRecord);
    return this.toProductDTO(nextRecord);
  }

  async hardDelete(id: string): Promise<boolean> {
    return this.productsMap.hardDelete(id);
  }

  async softDelete(id: string): Promise<boolean> {
    return this.productsMap.softDelete(id);
  }

  async addVariant(
    productId: string,
    input: AddVariantRecordInput,
  ): Promise<ProductVariantDTO> {
    const prod = this.productsMap.get(productId);
    if (!prod) throw new Error(`Product "${productId}" not found`);
    const dto: ProductVariantDTO = {
      id: generateEntityId("var"),
      productId,
      title: input.title,
      sku: input.sku ?? null,
      barcode: input.barcode ?? null,
      options: { ...(input.options ?? {}) },
      manageInventory: input.manageInventory ?? true,
      allowBackorder: input.allowBackorder ?? false,
      variantRank: input.variantRank ?? prod.variants.size,
      metadata: input.metadata ?? null,
    };
    prod.variants.set(dto.id, dto);
    return { ...dto, options: { ...dto.options } };
  }

  async updateVariant(
    productId: string,
    variantId: string,
    input: UpdateProductVariantInput,
  ): Promise<ProductVariantDTO | null> {
    const prod = this.productsMap.get(productId);
    if (!prod) return null;
    const target = prod.variants.get(variantId);
    if (!target) return null;
    const updated: ProductVariantDTO = {
      ...target,
      title: input.title !== undefined ? input.title : target.title,
      sku: input.sku !== undefined ? input.sku : target.sku,
      barcode: input.barcode !== undefined ? input.barcode : target.barcode,
      options: input.options !== undefined ? { ...input.options } : { ...target.options },
      manageInventory:
        input.manageInventory !== undefined ? input.manageInventory : target.manageInventory,
      allowBackorder:
        input.allowBackorder !== undefined ? input.allowBackorder : target.allowBackorder,
      variantRank: input.variantRank !== undefined ? input.variantRank : target.variantRank,
      metadata: input.metadata !== undefined ? input.metadata : target.metadata,
    };
    prod.variants.set(variantId, updated);
    return { ...updated, options: { ...updated.options } };
  }

  async deleteVariant(productId: string, variantId: string): Promise<boolean> {
    const prod = this.productsMap.get(productId);
    if (!prod) return false;
    return prod.variants.softDelete(variantId);
  }

  async listCollections(): Promise<ProductCollectionDTO[]> {
    return this.collectionsMap.values();
  }

  async createCollection(
    input: CreateProductCollectionInput & { handle: string },
  ): Promise<ProductCollectionDTO> {
    const dto: ProductCollectionDTO = {
      id: generateEntityId("pcol"),
      title: input.title,
      handle: input.handle,
      metadata: input.metadata ?? null,
    };
    this.collectionsMap.set(dto.id, dto);
    return dto;
  }

  async updateCollection(
    id: string,
    input: UpdateProductCollectionInput,
  ): Promise<ProductCollectionDTO | null> {
    const existing = this.collectionsMap.get(id);
    if (!existing) return null;
    const updated: ProductCollectionDTO = {
      ...existing,
      title: input.title ?? existing.title,
      handle: input.handle ?? existing.handle,
      metadata: input.metadata !== undefined ? input.metadata : existing.metadata,
    };
    this.collectionsMap.set(id, updated);
    return updated;
  }

  async deleteCollection(id: string): Promise<boolean> {
    return this.collectionsMap.softDelete(id);
  }

  async listCategories(): Promise<ProductCategoryDTO[]> {
    return this.categoriesMap.values().sort((a, b) => a.rank - b.rank);
  }

  async createCategory(
    input: CreateProductCategoryInput & { handle: string },
  ): Promise<ProductCategoryDTO> {
    const dto: ProductCategoryDTO = {
      id: generateEntityId("pcat"),
      name: input.name,
      handle: input.handle,
      parentCategoryId: input.parentCategoryId ?? null,
      rank: input.rank ?? 0,
      isActive: input.isActive ?? true,
      isInternal: input.isInternal ?? false,
      metadata: input.metadata ?? null,
    };
    this.categoriesMap.set(dto.id, dto);
    return dto;
  }

  async updateCategory(
    id: string,
    input: UpdateProductCategoryInput,
  ): Promise<ProductCategoryDTO | null> {
    const existing = this.categoriesMap.get(id);
    if (!existing) return null;
    const updated: ProductCategoryDTO = {
      ...existing,
      name: input.name ?? existing.name,
      handle: input.handle ?? existing.handle,
      parentCategoryId:
        input.parentCategoryId !== undefined
          ? input.parentCategoryId
          : existing.parentCategoryId,
      rank: input.rank ?? existing.rank,
      isActive: input.isActive ?? existing.isActive,
      isInternal: input.isInternal ?? existing.isInternal,
      metadata: input.metadata !== undefined ? input.metadata : existing.metadata,
    };
    this.categoriesMap.set(id, updated);
    return updated;
  }

  async deleteCategory(id: string): Promise<boolean> {
    return this.categoriesMap.softDelete(id);
  }
}

export class PostgresProductRepository implements ProductRepository {
  constructor(private readonly db: NodePgDatabase<Record<string, unknown>>) {}

  async hasHandle(
    kind: "product" | "collection" | "category",
    handle: string,
    excludeId?: string,
  ): Promise<boolean> {
    const tbl =
      kind === "product"
        ? products
        : kind === "collection"
          ? productCollections
          : productCategories;
    const condition = excludeId
      ? and(eq(tbl.handle, handle), ne(tbl.id, excludeId))
      : eq(tbl.handle, handle);
    const rows = await this.db.select({ id: tbl.id }).from(tbl).where(condition).limit(1);
    return rows.length > 0;
  }

  private toVariantDTO(v: typeof productVariants.$inferSelect): ProductVariantDTO {
    return {
      id: v.id,
      productId: v.productId,
      title: v.title,
      sku: v.sku ?? null,
      barcode: v.barcode ?? null,
      options: v.options,
      manageInventory: v.manageInventory,
      allowBackorder: v.allowBackorder,
      variantRank: v.variantRank,
      metadata: v.metadata ?? null,
    };
  }

  private async hydrateProducts(
    rows: Array<typeof products.$inferSelect>,
  ): Promise<ProductDTO[]> {
    if (rows.length === 0) return [];
    const productIds = rows.map((p) => p.id);

    const [optRows, varRows] = await Promise.all([
      this.db
        .select()
        .from(productOptions)
        .where(inArray(productOptions.productId, productIds)),
      this.db
        .select()
        .from(productVariants)
        .where(
          and(
            inArray(productVariants.productId, productIds),
            isNull(productVariants.deletedAt),
          ),
        )
        .orderBy(asc(productVariants.variantRank)),
    ]);

    const optionsByProduct = new Map<string, ProductOptionDTO[]>();
    for (const o of optRows) {
      const list = optionsByProduct.get(o.productId) ?? [];
      list.push({ id: o.id, productId: o.productId, title: o.title, values: o.values });
      optionsByProduct.set(o.productId, list);
    }

    const variantsByProduct = new Map<string, ProductVariantDTO[]>();
    for (const v of varRows) {
      const list = variantsByProduct.get(v.productId) ?? [];
      list.push(this.toVariantDTO(v));
      variantsByProduct.set(v.productId, list);
    }

    return rows.map((p) => ({
      id: p.id,
      title: p.title,
      subtitle: p.subtitle ?? null,
      handle: p.handle,
      description: p.description ?? null,
      status: p.status as ProductStatus,
      thumbnail: p.thumbnail ?? null,
      collectionId: p.collectionId ?? null,
      options: optionsByProduct.get(p.id) ?? [],
      variants: variantsByProduct.get(p.id) ?? [],
      metadata: p.metadata ?? null,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
    }));
  }

  async list(filters?: ProductListFilters): Promise<ProductDTO[]> {
    const conditions = [isNull(products.deletedAt)];
    if (filters?.status) conditions.push(eq(products.status, filters.status));
    if (filters?.handle) conditions.push(eq(products.handle, filters.handle));
    if (filters?.collectionId) {
      conditions.push(eq(products.collectionId, filters.collectionId));
    }
    if (filters?.ids) {
      if (filters.ids.length === 0) return [];
      conditions.push(inArray(products.id, filters.ids));
    }

    const rows = await this.db
      .select()
      .from(products)
      .where(and(...conditions));
    return this.hydrateProducts(rows);
  }

  async findById(id: string): Promise<ProductDTO | null> {
    const rows = await this.db
      .select()
      .from(products)
      .where(and(eq(products.id, id), isNull(products.deletedAt)))
      .limit(1);
    const hydrated = await this.hydrateProducts(rows);
    return hydrated[0] ?? null;
  }

  async findByIds(ids: string[]): Promise<ProductDTO[]> {
    return this.list({ ids });
  }

  async findVariantsByIds(variantIds: string[]): Promise<ProductVariantDTO[]> {
    if (variantIds.length === 0) return [];
    const rows = await this.db
      .select()
      .from(productVariants)
      .where(
        and(inArray(productVariants.id, variantIds), isNull(productVariants.deletedAt)),
      );
    return rows.map((v) => this.toVariantDTO(v));
  }

  async create(input: CreateProductInput & { handle: string }): Promise<ProductDTO> {
    const productId = generateEntityId("prod");
    const [inserted] = await this.db
      .insert(products)
      .values({
        id: productId,
        title: input.title,
        subtitle: input.subtitle ?? null,
        handle: input.handle,
        description: input.description ?? null,
        status: input.status ?? "draft",
        thumbnail: input.thumbnail ?? null,
        collectionId: input.collectionId ?? null,
        metadata: input.metadata ?? null,
      })
      .returning();

    for (const opt of input.options ?? []) {
      await this.db.insert(productOptions).values({
        id: generateEntityId("opt"),
        productId,
        title: opt.title,
        values: opt.values ?? [],
      });
    }

    const variantInputs =
      input.variants && input.variants.length > 0
        ? input.variants
        : [{ title: "Default Variant" }];

    for (let idx = 0; idx < variantInputs.length; idx++) {
      const v = variantInputs[idx]!;
      await this.db.insert(productVariants).values({
        id: generateEntityId("var"),
        productId,
        title: v.title,
        sku: v.sku ?? null,
        barcode: v.barcode ?? null,
        options: v.options ?? {},
        manageInventory: v.manageInventory ?? true,
        allowBackorder: v.allowBackorder ?? false,
        variantRank: v.variantRank ?? idx,
        metadata: v.metadata ?? null,
      });
    }

    const hydrated = await this.hydrateProducts(inserted ? [inserted] : []);
    return hydrated[0]!;
  }

  async update(id: string, input: UpdateProductInput): Promise<ProductDTO | null> {
    const values: Partial<typeof products.$inferInsert> = { updatedAt: new Date() };
    if (input.title !== undefined) values.title = input.title;
    if (input.subtitle !== undefined) values.subtitle = input.subtitle;
    if (input.handle !== undefined) values.handle = input.handle;
    if (input.description !== undefined) values.description = input.description;
    if (input.status !== undefined) values.status = input.status;
    if (input.thumbnail !== undefined) values.thumbnail = input.thumbnail;
    if (input.collectionId !== undefined) values.collectionId = input.collectionId;
    if (input.metadata !== undefined) values.metadata = input.metadata;

    const rows = await this.db
      .update(products)
      .set(values)
      .where(and(eq(products.id, id), isNull(products.deletedAt)))
      .returning();
    const hydrated = await this.hydrateProducts(rows);
    return hydrated[0] ?? null;
  }

  async hardDelete(id: string): Promise<boolean> {
    const rows = await this.db
      .delete(products)
      .where(eq(products.id, id))
      .returning({ id: products.id });
    return rows.length > 0;
  }

  async softDelete(id: string): Promise<boolean> {
    const rows = await this.db
      .update(products)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(products.id, id), isNull(products.deletedAt)))
      .returning({ id: products.id });
    return rows.length > 0;
  }

  async addVariant(
    productId: string,
    input: AddVariantRecordInput,
  ): Promise<ProductVariantDTO> {
    const [row] = await this.db
      .insert(productVariants)
      .values({
        id: generateEntityId("var"),
        productId,
        title: input.title,
        sku: input.sku ?? null,
        barcode: input.barcode ?? null,
        options: input.options ?? {},
        manageInventory: input.manageInventory ?? true,
        allowBackorder: input.allowBackorder ?? false,
        variantRank: input.variantRank ?? 0,
        metadata: input.metadata ?? null,
      })
      .returning();
    return this.toVariantDTO(row!);
  }

  async updateVariant(
    productId: string,
    variantId: string,
    input: UpdateProductVariantInput,
  ): Promise<ProductVariantDTO | null> {
    const values: Partial<typeof productVariants.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.title !== undefined) values.title = input.title;
    if (input.sku !== undefined) values.sku = input.sku;
    if (input.barcode !== undefined) values.barcode = input.barcode;
    if (input.options !== undefined) values.options = input.options;
    if (input.manageInventory !== undefined) values.manageInventory = input.manageInventory;
    if (input.allowBackorder !== undefined) values.allowBackorder = input.allowBackorder;
    if (input.variantRank !== undefined) values.variantRank = input.variantRank;
    if (input.metadata !== undefined) values.metadata = input.metadata;

    const rows = await this.db
      .update(productVariants)
      .set(values)
      .where(
        and(
          eq(productVariants.id, variantId),
          eq(productVariants.productId, productId),
          isNull(productVariants.deletedAt),
        ),
      )
      .returning();
    return rows[0] ? this.toVariantDTO(rows[0]) : null;
  }

  async deleteVariant(productId: string, variantId: string): Promise<boolean> {
    const rows = await this.db
      .update(productVariants)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(
        and(
          eq(productVariants.id, variantId),
          eq(productVariants.productId, productId),
          isNull(productVariants.deletedAt),
        ),
      )
      .returning({ id: productVariants.id });
    return rows.length > 0;
  }

  async listCollections(): Promise<ProductCollectionDTO[]> {
    const rows = await this.db
      .select()
      .from(productCollections)
      .where(isNull(productCollections.deletedAt));
    return rows.map((c) => ({
      id: c.id,
      title: c.title,
      handle: c.handle,
      metadata: c.metadata ?? null,
    }));
  }

  async createCollection(
    input: CreateProductCollectionInput & { handle: string },
  ): Promise<ProductCollectionDTO> {
    const [row] = await this.db
      .insert(productCollections)
      .values({
        id: generateEntityId("pcol"),
        title: input.title,
        handle: input.handle,
        metadata: input.metadata ?? null,
      })
      .returning();
    return {
      id: row!.id,
      title: row!.title,
      handle: row!.handle,
      metadata: row!.metadata ?? null,
    };
  }

  async updateCollection(
    id: string,
    input: UpdateProductCollectionInput,
  ): Promise<ProductCollectionDTO | null> {
    const values: Partial<typeof productCollections.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.title !== undefined) values.title = input.title;
    if (input.handle !== undefined) values.handle = input.handle;
    if (input.metadata !== undefined) values.metadata = input.metadata;
    const rows = await this.db
      .update(productCollections)
      .set(values)
      .where(and(eq(productCollections.id, id), isNull(productCollections.deletedAt)))
      .returning();
    return rows[0]
      ? {
          id: rows[0].id,
          title: rows[0].title,
          handle: rows[0].handle,
          metadata: rows[0].metadata ?? null,
        }
      : null;
  }

  async deleteCollection(id: string): Promise<boolean> {
    const rows = await this.db
      .update(productCollections)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(productCollections.id, id), isNull(productCollections.deletedAt)))
      .returning({ id: productCollections.id });
    return rows.length > 0;
  }

  async listCategories(): Promise<ProductCategoryDTO[]> {
    const rows = await this.db
      .select()
      .from(productCategories)
      .where(isNull(productCategories.deletedAt))
      .orderBy(asc(productCategories.rank));
    return rows.map((c) => ({
      id: c.id,
      name: c.name,
      handle: c.handle,
      parentCategoryId: c.parentCategoryId ?? null,
      rank: c.rank,
      isActive: c.isActive,
      isInternal: c.isInternal,
      metadata: c.metadata ?? null,
    }));
  }

  async createCategory(
    input: CreateProductCategoryInput & { handle: string },
  ): Promise<ProductCategoryDTO> {
    const [row] = await this.db
      .insert(productCategories)
      .values({
        id: generateEntityId("pcat"),
        name: input.name,
        handle: input.handle,
        parentCategoryId: input.parentCategoryId ?? null,
        rank: input.rank ?? 0,
        isActive: input.isActive ?? true,
        isInternal: input.isInternal ?? false,
        metadata: input.metadata ?? null,
      })
      .returning();
    return {
      id: row!.id,
      name: row!.name,
      handle: row!.handle,
      parentCategoryId: row!.parentCategoryId ?? null,
      rank: row!.rank,
      isActive: row!.isActive,
      isInternal: row!.isInternal,
      metadata: row!.metadata ?? null,
    };
  }

  async updateCategory(
    id: string,
    input: UpdateProductCategoryInput,
  ): Promise<ProductCategoryDTO | null> {
    const values: Partial<typeof productCategories.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.name !== undefined) values.name = input.name;
    if (input.handle !== undefined) values.handle = input.handle;
    if (input.parentCategoryId !== undefined) {
      values.parentCategoryId = input.parentCategoryId;
    }
    if (input.rank !== undefined) values.rank = input.rank;
    if (input.isActive !== undefined) values.isActive = input.isActive;
    if (input.isInternal !== undefined) values.isInternal = input.isInternal;
    if (input.metadata !== undefined) values.metadata = input.metadata;

    const rows = await this.db
      .update(productCategories)
      .set(values)
      .where(and(eq(productCategories.id, id), isNull(productCategories.deletedAt)))
      .returning();
    return rows[0]
      ? {
          id: rows[0].id,
          name: rows[0].name,
          handle: rows[0].handle,
          parentCategoryId: rows[0].parentCategoryId ?? null,
          rank: rows[0].rank,
          isActive: rows[0].isActive,
          isInternal: rows[0].isInternal,
          metadata: rows[0].metadata ?? null,
        }
      : null;
  }

  async deleteCategory(id: string): Promise<boolean> {
    const rows = await this.db
      .update(productCategories)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(productCategories.id, id), isNull(productCategories.deletedAt)))
      .returning({ id: productCategories.id });
    return rows.length > 0;
  }
}
