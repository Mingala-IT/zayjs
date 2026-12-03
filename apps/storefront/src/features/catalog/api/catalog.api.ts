import type {
  ProductCategoryDTO,
  ProductCollectionDTO,
  ProductDTO,
  RegionDTO,
} from "@zay/types";
import { STORE_API_URL, storeFetch } from "@/shared/api/client";

export interface PublicStoreConfig {
  id: string;
  name: string;
  defaultCurrencyCode: string;
  supportedCurrencyCodes: string[];
  defaultRegionId: string | null;
  defaultSalesChannelId: string | null;
}

export interface ShippingOptionDTO {
  id: string;
  providerId: string;
  name: string;
  amount: number;
  currencyCode: string;
  estimatedDays: number | null;
}

export const catalogApi = {
  async fetchStoreConfig(baseUrl = STORE_API_URL): Promise<PublicStoreConfig | null> {
    try {
      const data = await storeFetch<{ store?: PublicStoreConfig }>(
        "/store/store",
        {},
        baseUrl,
      );
      return data.store ?? null;
    } catch {
      return null;
    }
  },

  async fetchRegions(baseUrl = STORE_API_URL): Promise<RegionDTO[]> {
    try {
      const data = await storeFetch<{ regions?: RegionDTO[] }>(
        "/store/regions",
        {},
        baseUrl,
      );
      return data.regions ?? [];
    } catch {
      return [];
    }
  },

  async fetchCollections(baseUrl = STORE_API_URL): Promise<ProductCollectionDTO[]> {
    try {
      const data = await storeFetch<{ collections?: ProductCollectionDTO[] }>(
        "/store/collections",
        {},
        baseUrl,
      );
      return data.collections ?? [];
    } catch {
      return [];
    }
  },

  async fetchCategories(baseUrl = STORE_API_URL): Promise<ProductCategoryDTO[]> {
    try {
      const data = await storeFetch<{ product_categories?: ProductCategoryDTO[] }>(
        "/store/product-categories",
        {},
        baseUrl,
      );
      return data.product_categories ?? [];
    } catch {
      return [];
    }
  },

  async fetchShippingOptions(
    regionId?: string,
    baseUrl = STORE_API_URL,
  ): Promise<ShippingOptionDTO[]> {
    try {
      const qs = regionId ? `?region_id=${encodeURIComponent(regionId)}` : "";
      const data = await storeFetch<{ shipping_options?: ShippingOptionDTO[] }>(
        `/store/shipping-options${qs}`,
        {},
        baseUrl,
      );
      return data.shipping_options ?? [];
    } catch {
      return [];
    }
  },

  async fetchProducts(
    currencyCode = "usd",
    baseUrl = STORE_API_URL,
  ): Promise<{ products: ProductDTO[]; offline: boolean }> {
    try {
      const params = new URLSearchParams({ currency_code: currencyCode });
      const data = await storeFetch<{ products?: ProductDTO[] }>(
        `/store/products?${params.toString()}`,
        {},
        baseUrl,
      );
      return { products: data.products ?? [], offline: false };
    } catch {
      return { products: [], offline: true };
    }
  },

  async fetchProduct(
    id: string,
    currencyCode = "usd",
    baseUrl = STORE_API_URL,
  ): Promise<ProductDTO | null> {
    try {
      const params = new URLSearchParams({ currency_code: currencyCode });
      const data = await storeFetch<{ product?: ProductDTO }>(
        `/store/products/${id}?${params.toString()}`,
        {},
        baseUrl,
      );
      return data.product ?? null;
    } catch {
      return null;
    }
  },
};
