import { asc, desc, eq, inArray } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type {
  AddProductImageInput,
  CreateProductTagInput,
  CreateProductTypeInput,
  ProductImageDTO,
  ProductTagDTO,
  ProductTypeDTO,
} from "@zay/types";
import { generateEntityId } from "../id.js";
import {
  productImages,
  productTagProducts,
  productTags,
  productTypes,
} from "../schemas/product.js";

export interface CatalogExtRepository {
  listTypes(): Promise<ProductTypeDTO[]>;
  createType(input: CreateProductTypeInput): Promise<ProductTypeDTO>;
  deleteType(id: string): Promise<boolean>;

  listTags(): Promise<ProductTagDTO[]>;
  createTag(input: CreateProductTagInput): Promise<ProductTagDTO>;
  deleteTag(id: string): Promise<boolean>;
  setProductTags(productId: string, tagIds: string[]): Promise<ProductTagDTO[]>;
  listProductTags(productId: string): Promise<ProductTagDTO[]>;

  listImages(productId: string): Promise<ProductImageDTO[]>;
  addImage(productId: string, input: AddProductImageInput): Promise<ProductImageDTO>;
  deleteImage(imageId: string): Promise<boolean>;
}

export class InMemoryCatalogExtRepository implements CatalogExtRepository {
  private readonly types = new Map<string, ProductTypeDTO>();
  private readonly tags = new Map<string, ProductTagDTO>();
  private readonly productTagsMap = new Map<string, string[]>();
  private readonly images = new Map<string, ProductImageDTO>();

  async listTypes(): Promise<ProductTypeDTO[]> {
    return Array.from(this.types.values());
  }

  async createType(input: CreateProductTypeInput): Promise<ProductTypeDTO> {
    const dto: ProductTypeDTO = {
      id: generateEntityId("ptyp"),
      value: input.value.trim(),
      createdAt: new Date().toISOString(),
    };
    this.types.set(dto.id, dto);
    return dto;
  }

  async deleteType(id: string): Promise<boolean> {
    return this.types.delete(id);
  }

  async listTags(): Promise<ProductTagDTO[]> {
    return Array.from(this.tags.values());
  }

  async createTag(input: CreateProductTagInput): Promise<ProductTagDTO> {
    const dto: ProductTagDTO = {
      id: generateEntityId("ptag"),
      value: input.value.trim(),
      createdAt: new Date().toISOString(),
    };
    this.tags.set(dto.id, dto);
    return dto;
  }

  async deleteTag(id: string): Promise<boolean> {
    return this.tags.delete(id);
  }

  async setProductTags(productId: string, tagIds: string[]): Promise<ProductTagDTO[]> {
    this.productTagsMap.set(productId, Array.from(new Set(tagIds)));
    return this.listProductTags(productId);
  }

  async listProductTags(productId: string): Promise<ProductTagDTO[]> {
    const ids = this.productTagsMap.get(productId) ?? [];
    return ids
      .map((id) => this.tags.get(id))
      .filter((t): t is ProductTagDTO => Boolean(t));
  }

  async listImages(productId: string): Promise<ProductImageDTO[]> {
    return Array.from(this.images.values())
      .filter((img) => img.productId === productId)
      .sort((a, b) => a.rank - b.rank);
  }

  async addImage(
    productId: string,
    input: AddProductImageInput,
  ): Promise<ProductImageDTO> {
    const dto: ProductImageDTO = {
      id: generateEntityId("pimg"),
      productId,
      url: input.url,
      alt: input.alt ?? null,
      rank: input.rank ?? 0,
      createdAt: new Date().toISOString(),
    };
    this.images.set(dto.id, dto);
    return dto;
  }

  async deleteImage(imageId: string): Promise<boolean> {
    return this.images.delete(imageId);
  }
}

export class PostgresCatalogExtRepository implements CatalogExtRepository {
  constructor(private readonly db: NodePgDatabase<Record<string, unknown>>) {}

  async listTypes(): Promise<ProductTypeDTO[]> {
    const rows = await this.db
      .select()
      .from(productTypes)
      .orderBy(desc(productTypes.createdAt));
    return rows.map((r) => ({
      id: r.id,
      value: r.value,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async createType(input: CreateProductTypeInput): Promise<ProductTypeDTO> {
    const [row] = await this.db
      .insert(productTypes)
      .values({ id: generateEntityId("ptyp"), value: input.value.trim() })
      .returning();
    return {
      id: row!.id,
      value: row!.value,
      createdAt: row!.createdAt.toISOString(),
    };
  }

  async deleteType(id: string): Promise<boolean> {
    const rows = await this.db
      .delete(productTypes)
      .where(eq(productTypes.id, id))
      .returning({ id: productTypes.id });
    return rows.length > 0;
  }

  async listTags(): Promise<ProductTagDTO[]> {
    const rows = await this.db
      .select()
      .from(productTags)
      .orderBy(desc(productTags.createdAt));
    return rows.map((r) => ({
      id: r.id,
      value: r.value,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async createTag(input: CreateProductTagInput): Promise<ProductTagDTO> {
    const [row] = await this.db
      .insert(productTags)
      .values({ id: generateEntityId("ptag"), value: input.value.trim() })
      .returning();
    return {
      id: row!.id,
      value: row!.value,
      createdAt: row!.createdAt.toISOString(),
    };
  }

  async deleteTag(id: string): Promise<boolean> {
    const rows = await this.db
      .delete(productTags)
      .where(eq(productTags.id, id))
      .returning({ id: productTags.id });
    return rows.length > 0;
  }

  async setProductTags(productId: string, tagIds: string[]): Promise<ProductTagDTO[]> {
    await this.db
      .delete(productTagProducts)
      .where(eq(productTagProducts.productId, productId));
    const unique = Array.from(new Set(tagIds));
    if (unique.length > 0) {
      await this.db
        .insert(productTagProducts)
        .values(unique.map((productTagId) => ({ productId, productTagId })))
        .onConflictDoNothing();
    }
    return this.listProductTags(productId);
  }

  async listProductTags(productId: string): Promise<ProductTagDTO[]> {
    const linkRows = await this.db
      .select({ tagId: productTagProducts.productTagId })
      .from(productTagProducts)
      .where(eq(productTagProducts.productId, productId));
    if (linkRows.length === 0) return [];
    const tagRows = await this.db
      .select()
      .from(productTags)
      .where(inArray(productTags.id, linkRows.map((l) => l.tagId)));
    return tagRows.map((r) => ({
      id: r.id,
      value: r.value,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async listImages(productId: string): Promise<ProductImageDTO[]> {
    const rows = await this.db
      .select()
      .from(productImages)
      .where(eq(productImages.productId, productId))
      .orderBy(asc(productImages.rank), asc(productImages.createdAt));
    return rows.map((r) => ({
      id: r.id,
      productId: r.productId,
      url: r.url,
      alt: r.alt ?? null,
      rank: r.rank,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async addImage(
    productId: string,
    input: AddProductImageInput,
  ): Promise<ProductImageDTO> {
    const [row] = await this.db
      .insert(productImages)
      .values({
        id: generateEntityId("pimg"),
        productId,
        url: input.url,
        alt: input.alt ?? null,
        rank: input.rank ?? 0,
      })
      .returning();
    return {
      id: row!.id,
      productId: row!.productId,
      url: row!.url,
      alt: row!.alt ?? null,
      rank: row!.rank,
      createdAt: row!.createdAt.toISOString(),
    };
  }

  async deleteImage(imageId: string): Promise<boolean> {
    const rows = await this.db
      .delete(productImages)
      .where(eq(productImages.id, imageId))
      .returning({ id: productImages.id });
    return rows.length > 0;
  }
}
