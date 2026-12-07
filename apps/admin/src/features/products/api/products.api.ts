import type {
  PriceDTO,
  ProductCategoryDTO,
  ProductCollectionDTO,
  ProductDTO,
  ProductStatus,
  ProductVariantDTO,
  SalesChannelDTO,
} from "@zay/types";
import { adminFetch, buildQueryString } from "@/shared/api/client";
import type { DeleteResponse } from "@/shared/api/types";

export interface ProductsListParams {
  q?: string;
  status?: string;
  salesChannelId?: string;
  limit?: number;
  offset?: number;
  currencyCode?: string;
}

export function extractVariantPrices(variant: ProductVariantDTO): PriceDTO[] {
  const raw = variant.metadata?.prices;
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (entry): entry is PriceDTO =>
      typeof entry === "object" &&
      entry !== null &&
      "currencyCode" in entry &&
      "amount" in entry,
  );
}

export const productsApi = {
  list(params: ProductsListParams = {}) {
    const qs = buildQueryString({
      currency_code: params.currencyCode ?? "usd",
      limit: params.limit ?? 15,
      offset: params.offset ?? 0,
      q: params.q,
      status: params.status,
      sales_channel_id: params.salesChannelId,
    });
    return adminFetch<{ products: ProductDTO[]; count: number }>(`/admin/products${qs}`);
  },

  retrieve(id: string) {
    return adminFetch<{ product: ProductDTO }>(
      `/admin/products/${id}?currency_code=usd`,
    );
  },

  create(payload: {
    title: string;
    subtitle: string | null;
    description: string | null;
    thumbnail: string | null;
    status: "draft" | "published";
    collectionId: string | null;
    salesChannelIds: string[];
    autoCreateInventory?: boolean;
    variants: Array<{
      title: string;
      sku: string | null;
      prices: Array<{ currencyCode: string; amount: number }>;
    }>;
  }) {
    return adminFetch<{ product: ProductDTO }>("/admin/products", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  update(
    id: string,
    payload: {
      title: string;
      subtitle: string | null;
      description: string | null;
      status: ProductStatus;
    },
  ) {
    return adminFetch<{ product: ProductDTO }>(`/admin/products/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  delete(id: string) {
    return adminFetch<DeleteResponse>(`/admin/products/${id}`, { method: "DELETE" });
  },

  addVariant(
    productId: string,
    payload: {
      title: string;
      sku: string | null;
      prices: Array<{ currencyCode: string; amount: number }>;
    },
  ) {
    return adminFetch<{ variant: ProductVariantDTO }>(
      `/admin/products/${productId}/variants`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
  },

  replaceVariantPrices(
    productId: string,
    variantId: string,
    prices: Array<{ currencyCode: string; amount: number }>,
  ) {
    return adminFetch(`/admin/products/${productId}/variants/${variantId}/prices`, {
      method: "PUT",
      body: JSON.stringify({ prices }),
    });
  },

  listCollections(params: { q?: string; limit?: number; offset?: number } = {}) {
    const qs = buildQueryString({
      limit: params.limit ?? 20,
      offset: params.offset ?? 0,
      q: params.q,
    });
    return adminFetch<{ collections: ProductCollectionDTO[]; count: number }>(
      `/admin/collections${qs}`,
    );
  },

  createCollection(payload: { title: string; handle?: string }) {
    return adminFetch<{ collection: ProductCollectionDTO }>("/admin/collections", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateCollection(id: string, payload: { title: string; handle?: string }) {
    return adminFetch<{ collection: ProductCollectionDTO }>(`/admin/collections/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteCollection(id: string) {
    return adminFetch<DeleteResponse>(`/admin/collections/${id}`, { method: "DELETE" });
  },

  listCategories(params: { q?: string; limit?: number; offset?: number } = {}) {
    const qs = buildQueryString({
      limit: params.limit ?? 20,
      offset: params.offset ?? 0,
      q: params.q,
    });
    return adminFetch<{ product_categories: ProductCategoryDTO[]; count: number }>(
      `/admin/product-categories${qs}`,
    );
  },

  createCategory(payload: {
    name: string;
    handle?: string;
    parentCategoryId: string | null;
    isActive: boolean;
    isInternal: boolean;
  }) {
    return adminFetch<{ product_category: ProductCategoryDTO }>(
      "/admin/product-categories",
      { method: "POST", body: JSON.stringify(payload) },
    );
  },

  updateCategory(
    id: string,
    payload: {
      name: string;
      handle?: string;
      parentCategoryId: string | null;
      isActive: boolean;
      isInternal: boolean;
    },
  ) {
    return adminFetch<{ product_category: ProductCategoryDTO }>(
      `/admin/product-categories/${id}`,
      { method: "PATCH", body: JSON.stringify(payload) },
    );
  },

  deleteCategory(id: string) {
    return adminFetch<DeleteResponse>(`/admin/product-categories/${id}`, {
      method: "DELETE",
    });
  },

  listSalesChannels() {
    return adminFetch<{ sales_channels: SalesChannelDTO[] }>("/admin/sales-channels");
  },
};
