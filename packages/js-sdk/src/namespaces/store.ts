import type {
  CartDTO,
  CreateCustomerAddressInput,
  CustomerAddressDTO,
  CustomerDTO,
  OrderDTO,
  ProductCategoryDTO,
  ProductCollectionDTO,
  ProductDTO,
  RegionDTO,
  UpdateCartInput,
  UpdateCustomerAddressInput,
  UpdateCustomerInput,
} from "@zay/types";
import type { ZayHttpClient, ZayRequestOptions } from "../client.js";

export interface PublicStoreConfigDTO {
  id: string;
  name: string;
  defaultCurrencyCode: string;
  supportedCurrencyCodes: string[];
  defaultRegionId: string | null;
  defaultSalesChannelId: string | null;
}

export interface StoreShippingOptionDTO {
  id: string;
  providerId: string;
  name: string;
  amount: number;
  currencyCode: string;
  estimatedDays: number | null;
}

export function createStoreNamespace(client: ZayHttpClient) {
  return {
    config: {
      retrieve(options?: ZayRequestOptions) {
        return client.get<{ store: PublicStoreConfigDTO }>("/store/store", options);
      },
    },

    regions: {
      list(options?: ZayRequestOptions) {
        return client.get<{ regions: RegionDTO[] }>("/store/regions", options);
      },
    },

    collections: {
      list(options?: ZayRequestOptions) {
        return client.get<{ collections: ProductCollectionDTO[] }>(
          "/store/collections",
          options,
        );
      },
    },

    categories: {
      list(options?: ZayRequestOptions) {
        return client.get<{ product_categories: ProductCategoryDTO[] }>(
          "/store/product-categories",
          options,
        );
      },
    },

    products: {
      list(
        params: {
          currencyCode?: string;
          q?: string;
          collectionId?: string;
          categoryId?: string;
          limit?: number;
          offset?: number;
        } = {},
        options?: ZayRequestOptions,
      ) {
        return client.get<{ products: ProductDTO[]; count?: number }>("/store/products", {
          ...options,
          query: {
            currency_code: params.currencyCode,
            q: params.q,
            collection_id: params.collectionId,
            category_id: params.categoryId,
            limit: params.limit,
            offset: params.offset,
            ...options?.query,
          },
        });
      },

      retrieve(
        id: string,
        params: { currencyCode?: string } = {},
        options?: ZayRequestOptions,
      ) {
        return client.get<{ product: ProductDTO }>(
          `/store/products/${encodeURIComponent(id)}`,
          {
            ...options,
            query: {
              currency_code: params.currencyCode,
              ...options?.query,
            },
          },
        );
      },
    },

    shippingOptions: {
      list(
        params: {
          regionId?: string;
          countryCode?: string;
          subtotal?: number;
        } = {},
        options?: ZayRequestOptions,
      ) {
        return client.get<{ shipping_options: StoreShippingOptionDTO[]; count: number }>(
          "/store/shipping-options",
          {
            ...options,
            query: {
              region_id: params.regionId,
              country_code: params.countryCode?.toLowerCase(),
              subtotal: params.subtotal,
              ...options?.query,
            },
          },
        );
      },
    },

    carts: {
      create(
        payload: { regionId: string; salesChannelId?: string; email?: string },
        options?: ZayRequestOptions,
      ) {
        return client.post<{ cart: CartDTO }>("/store/carts", payload, options);
      },

      retrieve(cartId: string, options?: ZayRequestOptions) {
        return client.get<{ cart: CartDTO }>(
          `/store/carts/${encodeURIComponent(cartId)}`,
          options,
        );
      },

      update(
        cartId: string,
        payload: UpdateCartInput,
        options?: ZayRequestOptions,
      ) {
        return client.patch<{ cart: CartDTO }>(
          `/store/carts/${encodeURIComponent(cartId)}`,
          payload,
          options,
        );
      },

      addLineItem(
        cartId: string,
        payload: { variantId: string; quantity?: number },
        options?: ZayRequestOptions,
      ) {
        return client.post<{ cart: CartDTO }>(
          `/store/carts/${encodeURIComponent(cartId)}/line-items`,
          { variantId: payload.variantId, quantity: payload.quantity ?? 1 },
          options,
        );
      },

      updateLineItem(
        cartId: string,
        lineId: string,
        payload: { quantity: number },
        options?: ZayRequestOptions,
      ) {
        return client.patch<{ cart: CartDTO }>(
          `/store/carts/${encodeURIComponent(cartId)}/line-items/${encodeURIComponent(lineId)}`,
          payload,
          options,
        );
      },

      removeLineItem(
        cartId: string,
        lineId: string,
        options?: ZayRequestOptions,
      ) {
        return client.delete<{ cart: CartDTO }>(
          `/store/carts/${encodeURIComponent(cartId)}/line-items/${encodeURIComponent(lineId)}`,
          options,
        );
      },

      applyPromotion(
        cartId: string,
        payload: { code: string },
        options?: ZayRequestOptions,
      ) {
        return client.post<{ cart: CartDTO }>(
          `/store/carts/${encodeURIComponent(cartId)}/promotions`,
          payload,
          options,
        );
      },

      addShippingMethod(
        cartId: string,
        payload: { shippingOptionId?: string; providerId?: string; name?: string } = {},
        options?: ZayRequestOptions,
      ) {
        return client.post<{ cart: CartDTO }>(
          `/store/carts/${encodeURIComponent(cartId)}/shipping-methods`,
          {
            shippingOptionId: payload.shippingOptionId,
            providerId: payload.providerId ?? "flat-rate",
            name: payload.name ?? "Standard Shipping",
          },
          options,
        );
      },

      complete(cartId: string, options?: ZayRequestOptions) {
        return client.post<{ order: OrderDTO }>(
          `/store/carts/${encodeURIComponent(cartId)}/complete`,
          undefined,
          options,
        );
      },
    },

    orders: {
      listMine(options?: ZayRequestOptions) {
        return client.get<{ orders: OrderDTO[]; count: number }>(
          "/store/orders",
          options,
        );
      },

      retrieve(id: string, options?: ZayRequestOptions) {
        return client.get<{ order: OrderDTO }>(
          `/store/orders/${encodeURIComponent(id)}`,
          options,
        );
      },
    },

    customers: {
      retrieveMe(options?: ZayRequestOptions) {
        return client.get<{ customer: CustomerDTO }>("/store/customers/me", options);
      },

      updateMe(payload: UpdateCustomerInput, options?: ZayRequestOptions) {
        return client.patch<{ customer: CustomerDTO }>(
          "/store/customers/me",
          payload,
          options,
        );
      },

      addAddress(payload: CreateCustomerAddressInput, options?: ZayRequestOptions) {
        return client.post<{ address: CustomerAddressDTO }>(
          "/store/customers/me/addresses",
          payload,
          options,
        );
      },

      updateAddress(
        addressId: string,
        payload: UpdateCustomerAddressInput,
        options?: ZayRequestOptions,
      ) {
        return client.patch<{ address: CustomerAddressDTO }>(
          `/store/customers/me/addresses/${encodeURIComponent(addressId)}`,
          payload,
          options,
        );
      },

      deleteAddress(addressId: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/store/customers/me/addresses/${encodeURIComponent(addressId)}`,
          options,
        );
      },
    },
  };
}

export type StoreNamespace = ReturnType<typeof createStoreNamespace>;
