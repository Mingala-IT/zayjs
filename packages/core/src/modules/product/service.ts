import type {
  AddVariantRecordInput,
  ProductListFilters,
  ProductRepository,
} from "@zay/db";
import {
  createProductCategorySchema,
  createProductCollectionSchema,
  createProductSchema,
  createProductVariantSchema,
  updateProductCategorySchema,
  updateProductCollectionSchema,
  updateProductSchema,
  updateProductVariantSchema,
  type CreateProductCategoryInput,
  type CreateProductCollectionInput,
  type CreateProductInput,
  type EventBusLike,
  type ProductCategoryDTO,
  type ProductCollectionDTO,
  type ProductDTO,
  type ProductVariantDTO,
  type UpdateProductCategoryInput,
  type UpdateProductCollectionInput,
  type UpdateProductInput,
  type UpdateProductVariantInput,
} from "@zay/types";

function slugifyHandle(title: string): string {
  const base = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base.length > 0 ? base : `item-${Date.now()}`;
}

export class ProductService {
  constructor(
    private readonly repo: ProductRepository,
    private readonly events?: EventBusLike,
  ) {}

  list(filters?: ProductListFilters): Promise<ProductDTO[]> {
    return this.repo.list(filters);
  }

  retrieve(id: string): Promise<ProductDTO | null> {
    return this.repo.findById(id);
  }

  findByIds(ids: string[]): Promise<ProductDTO[]> {
    return this.repo.findByIds(ids);
  }

  findVariantsByIds(variantIds: string[]): Promise<ProductVariantDTO[]> {
    return this.repo.findVariantsByIds(variantIds);
  }

  async create(rawInput: CreateProductInput): Promise<ProductDTO> {
    const parsed = createProductSchema.parse(rawInput);
    const handle = parsed.handle ?? slugifyHandle(parsed.title);
    return this.repo.create({ ...parsed, handle });
  }

  async update(id: string, rawInput: UpdateProductInput): Promise<ProductDTO | null> {
    const parsed = updateProductSchema.parse(rawInput);
    const updated = await this.repo.update(id, parsed);
    if (updated) {
      await this.events?.emit("product.updated", { productId: updated.id });
    }
    return updated;
  }

  hardDelete(id: string): Promise<boolean> {
    return this.repo.hardDelete(id);
  }

  async delete(id: string): Promise<boolean> {
    const deleted = await this.repo.softDelete(id);
    if (deleted) {
      await this.events?.emit("product.deleted", { productId: id });
    }
    return deleted;
  }

  // Variant CRUD
  async addVariant(
    productId: string,
    rawInput: AddVariantRecordInput,
  ): Promise<ProductVariantDTO> {
    const parsed = createProductVariantSchema.parse(rawInput);
    return this.repo.addVariant(productId, parsed);
  }

  async updateVariant(
    productId: string,
    variantId: string,
    rawInput: UpdateProductVariantInput,
  ): Promise<ProductVariantDTO | null> {
    const parsed = updateProductVariantSchema.parse(rawInput);
    return this.repo.updateVariant(productId, variantId, parsed);
  }

  deleteVariant(productId: string, variantId: string): Promise<boolean> {
    return this.repo.deleteVariant(productId, variantId);
  }

  // Collections CRUD
  listCollections(): Promise<ProductCollectionDTO[]> {
    return this.repo.listCollections();
  }

  createCollection(
    rawInput: CreateProductCollectionInput,
  ): Promise<ProductCollectionDTO> {
    const parsed = createProductCollectionSchema.parse(rawInput);
    const handle = parsed.handle ?? slugifyHandle(parsed.title);
    return this.repo.createCollection({ ...parsed, handle });
  }

  updateCollection(
    id: string,
    rawInput: UpdateProductCollectionInput,
  ): Promise<ProductCollectionDTO | null> {
    const parsed = updateProductCollectionSchema.parse(rawInput);
    return this.repo.updateCollection(id, parsed);
  }

  deleteCollection(id: string): Promise<boolean> {
    return this.repo.deleteCollection(id);
  }

  // Categories CRUD
  listCategories(): Promise<ProductCategoryDTO[]> {
    return this.repo.listCategories();
  }

  createCategory(
    rawInput: CreateProductCategoryInput,
  ): Promise<ProductCategoryDTO> {
    const parsed = createProductCategorySchema.parse(rawInput);
    const handle = parsed.handle ?? slugifyHandle(parsed.name);
    return this.repo.createCategory({ ...parsed, handle });
  }

  updateCategory(
    id: string,
    rawInput: UpdateProductCategoryInput,
  ): Promise<ProductCategoryDTO | null> {
    const parsed = updateProductCategorySchema.parse(rawInput);
    return this.repo.updateCategory(id, parsed);
  }

  deleteCategory(id: string): Promise<boolean> {
    return this.repo.deleteCategory(id);
  }
}
