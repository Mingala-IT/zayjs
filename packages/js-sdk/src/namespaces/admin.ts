import type {
  ApiKeyDTO,
  CreateApiKeyInput,
  CreateCustomerAddressInput,
  CreateCustomerInput,
  CreateDraftOrderInput,
  CreateFulfillmentSetInput,
  CreateInviteInput,
  CreateOrderClaimInput,
  CreateOrderExchangeInput,
  CreatePriceListInput,
  CreateProductCategoryInput,
  CreateProductCollectionInput,
  CreateProductInput,
  CreatePromotionInput,
  CreateRegionInput,
  CreateSalesChannelInput,
  CreateServiceZoneInput,
  CreateShippingOptionInput,
  CreateShippingProfileInput,
  CreateStockLocationInput,
  CreateTaxRateInput,
  CreateTaxRegionInput,
  CreateWebhookInput,
  CustomerAddressDTO,
  CustomerDTO,
  DraftOrderDTO,
  FulfillmentSetDTO,
  InventoryItemDTO,
  OrderClaimDTO,
  OrderDTO,
  OrderExchangeDTO,
  OutboxEventDTO,
  OutboxStatus,
  PriceListDTO,
  ProductCategoryDTO,
  ProductCollectionDTO,
  ProductDTO,
  PromotionDTO,
  RegionDTO,
  SalesChannelDTO,
  ServiceZoneDTO,
  ShippingOptionDTO,
  ShippingProfileDTO,
  StaffInviteDTO,
  StaffUserDTO,
  StockLocationDTO,
  StoreSettingsDTO,
  TaxRateDTO,
  TaxRegionDTO,
  UpdateCustomerInput,
  UpdateProductInput,
  UpdatePromotionInput,
  UpdateStoreInput,
  UpdateUserRolesInput,
  WebhookEndpointDTO,
  WorkflowExecutionDTO,
} from "@zay/types";
import type { ZayHttpClient, ZayRequestOptions } from "../client.js";

export interface UploadedFileDTO {
  key: string;
  url: string;
  size: number;
  mimeType: string;
}

export interface QueueStatsDTO {
  mode: "local" | "bullmq" | "memory";
  queueName: string;
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
}

export interface DeadLetterWebhookJobDTO {
  jobId: string;
  name: string;
  data: {
    eventId: string;
    eventName: string;
    payload: unknown;
    createdAt: string;
  };
  attemptsMade: number;
  maxAttempts: number;
  failedReason: string;
  timestamp: number;
  finishedOn: number | null;
}

export function createAdminNamespace(client: ZayHttpClient) {
  return {
    products: {
      list(
        params: { q?: string; status?: string; limit?: number; offset?: number } = {},
        options?: ZayRequestOptions,
      ) {
        return client.get<{ products: ProductDTO[]; count: number }>("/admin/products", {
          ...options,
          query: { ...params, ...options?.query },
        });
      },

      retrieve(id: string, options?: ZayRequestOptions) {
        return client.get<{ product: ProductDTO }>(
          `/admin/products/${encodeURIComponent(id)}`,
          options,
        );
      },

      create(payload: CreateProductInput, options?: ZayRequestOptions) {
        return client.post<{ product: ProductDTO }>("/admin/products", payload, options);
      },

      update(id: string, payload: UpdateProductInput, options?: ZayRequestOptions) {
        return client.patch<{ product: ProductDTO }>(
          `/admin/products/${encodeURIComponent(id)}`,
          payload,
          options,
        );
      },

      delete(id: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/admin/products/${encodeURIComponent(id)}`,
          options,
        );
      },
    },

    collections: {
      list(options?: ZayRequestOptions) {
        return client.get<{ collections: ProductCollectionDTO[] }>(
          "/admin/collections",
          options,
        );
      },

      create(payload: CreateProductCollectionInput, options?: ZayRequestOptions) {
        return client.post<{ collection: ProductCollectionDTO }>(
          "/admin/collections",
          payload,
          options,
        );
      },

      delete(id: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/admin/collections/${encodeURIComponent(id)}`,
          options,
        );
      },
    },

    categories: {
      list(options?: ZayRequestOptions) {
        return client.get<{ product_categories: ProductCategoryDTO[] }>(
          "/admin/product-categories",
          options,
        );
      },

      create(payload: CreateProductCategoryInput, options?: ZayRequestOptions) {
        return client.post<{ product_category: ProductCategoryDTO }>(
          "/admin/product-categories",
          payload,
          options,
        );
      },

      delete(id: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/admin/product-categories/${encodeURIComponent(id)}`,
          options,
        );
      },
    },

    orders: {
      list(
        params: { q?: string; status?: string; limit?: number; offset?: number } = {},
        options?: ZayRequestOptions,
      ) {
        return client.get<{ orders: OrderDTO[]; count: number }>("/admin/orders", {
          ...options,
          query: { ...params, ...options?.query },
        });
      },

      retrieve(id: string, options?: ZayRequestOptions) {
        return client.get<{ order: OrderDTO }>(
          `/admin/orders/${encodeURIComponent(id)}`,
          options,
        );
      },

      capturePayment(id: string, options?: ZayRequestOptions) {
        return client.post<{ order: OrderDTO }>(
          `/admin/orders/${encodeURIComponent(id)}/capture`,
          undefined,
          options,
        );
      },

      refund(
        id: string,
        payload: { amount: number; reason?: string },
        options?: ZayRequestOptions,
      ) {
        return client.post<{ order: OrderDTO }>(
          `/admin/orders/${encodeURIComponent(id)}/refund`,
          payload,
          options,
        );
      },

      cancel(id: string, options?: ZayRequestOptions) {
        return client.post<{ order: OrderDTO }>(
          `/admin/orders/${encodeURIComponent(id)}/cancel`,
          undefined,
          options,
        );
      },

      listExchanges(orderId: string, options?: ZayRequestOptions) {
        return client.get<{ exchanges: OrderExchangeDTO[]; count: number }>(
          `/admin/orders/${encodeURIComponent(orderId)}/exchanges`,
          options,
        );
      },

      createExchange(
        orderId: string,
        payload: CreateOrderExchangeInput,
        options?: ZayRequestOptions,
      ) {
        return client.post<{ exchange: OrderExchangeDTO }>(
          `/admin/orders/${encodeURIComponent(orderId)}/exchanges`,
          payload,
          options,
        );
      },

      cancelExchange(
        orderId: string,
        exchangeId: string,
        options?: ZayRequestOptions,
      ) {
        return client.post<{ exchange: OrderExchangeDTO }>(
          `/admin/orders/${encodeURIComponent(orderId)}/exchanges/${encodeURIComponent(exchangeId)}/cancel`,
          undefined,
          options,
        );
      },

      listClaims(orderId: string, options?: ZayRequestOptions) {
        return client.get<{ claims: OrderClaimDTO[]; count: number }>(
          `/admin/orders/${encodeURIComponent(orderId)}/claims`,
          options,
        );
      },

      createClaim(
        orderId: string,
        payload: CreateOrderClaimInput,
        options?: ZayRequestOptions,
      ) {
        return client.post<{ claim: OrderClaimDTO }>(
          `/admin/orders/${encodeURIComponent(orderId)}/claims`,
          payload,
          options,
        );
      },

      resolveClaim(
        orderId: string,
        claimId: string,
        payload: { note?: string | null } = {},
        options?: ZayRequestOptions,
      ) {
        return client.post<{ claim: OrderClaimDTO }>(
          `/admin/orders/${encodeURIComponent(orderId)}/claims/${encodeURIComponent(claimId)}/resolve`,
          payload,
          options,
        );
      },
    },

    draftOrders: {
      list(options?: ZayRequestOptions) {
        return client.get<{ draft_orders: DraftOrderDTO[] }>(
          "/admin/draft-orders",
          options,
        );
      },

      create(payload: CreateDraftOrderInput, options?: ZayRequestOptions) {
        return client.post<{ draft_order: DraftOrderDTO }>(
          "/admin/draft-orders",
          payload,
          options,
        );
      },

      complete(id: string, options?: ZayRequestOptions) {
        return client.post<{ order: OrderDTO }>(
          `/admin/draft-orders/${encodeURIComponent(id)}/complete`,
          undefined,
          options,
        );
      },
    },

    customers: {
      list(
        params: { q?: string; limit?: number; offset?: number } = {},
        options?: ZayRequestOptions,
      ) {
        return client.get<{ customers: CustomerDTO[]; count: number }>(
          "/admin/customers",
          {
            ...options,
            query: { ...params, ...options?.query },
          },
        );
      },

      retrieve(id: string, options?: ZayRequestOptions) {
        return client.get<{ customer: CustomerDTO }>(
          `/admin/customers/${encodeURIComponent(id)}`,
          options,
        );
      },

      create(payload: CreateCustomerInput, options?: ZayRequestOptions) {
        return client.post<{ customer: CustomerDTO }>(
          "/admin/customers",
          payload,
          options,
        );
      },

      update(id: string, payload: UpdateCustomerInput, options?: ZayRequestOptions) {
        return client.patch<{ customer: CustomerDTO }>(
          `/admin/customers/${encodeURIComponent(id)}`,
          payload,
          options,
        );
      },

      addAddress(
        customerId: string,
        payload: CreateCustomerAddressInput,
        options?: ZayRequestOptions,
      ) {
        return client.post<{ address: CustomerAddressDTO }>(
          `/admin/customers/${encodeURIComponent(customerId)}/addresses`,
          payload,
          options,
        );
      },

      delete(id: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/admin/customers/${encodeURIComponent(id)}`,
          options,
        );
      },
    },

    inventory: {
      listItems(options?: ZayRequestOptions) {
        return client.get<{ inventory_items: InventoryItemDTO[] }>(
          "/admin/inventory-items",
          options,
        );
      },

      listLocations(options?: ZayRequestOptions) {
        return client.get<{ stock_locations: StockLocationDTO[] }>(
          "/admin/stock-locations",
          options,
        );
      },

      createLocation(payload: CreateStockLocationInput, options?: ZayRequestOptions) {
        return client.post<{ stock_location: StockLocationDTO }>(
          "/admin/stock-locations",
          payload,
          options,
        );
      },

      updateLocationSalesChannels(
        locationId: string,
        payload: {
          add?: Array<string | { salesChannelId: string; priority?: number }>;
          remove?: string[];
        },
        options?: ZayRequestOptions,
      ) {
        return client.post<{
          stock_location: StockLocationDTO;
          added: number;
          removed: number;
        }>(
          `/admin/stock-locations/${encodeURIComponent(locationId)}/sales-channels`,
          payload,
          options,
        );
      },
    },

    promotions: {
      list(options?: ZayRequestOptions) {
        return client.get<{ promotions: PromotionDTO[] }>("/admin/promotions", options);
      },

      create(payload: CreatePromotionInput, options?: ZayRequestOptions) {
        return client.post<{ promotion: PromotionDTO }>(
          "/admin/promotions",
          payload,
          options,
        );
      },

      update(id: string, payload: UpdatePromotionInput, options?: ZayRequestOptions) {
        return client.patch<{ promotion: PromotionDTO }>(
          `/admin/promotions/${encodeURIComponent(id)}`,
          payload,
          options,
        );
      },

      delete(id: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/admin/promotions/${encodeURIComponent(id)}`,
          options,
        );
      },
    },

    priceLists: {
      list(options?: ZayRequestOptions) {
        return client.get<{ price_lists: PriceListDTO[] }>("/admin/price-lists", options);
      },

      create(payload: CreatePriceListInput, options?: ZayRequestOptions) {
        return client.post<{ price_list: PriceListDTO }>(
          "/admin/price-lists",
          payload,
          options,
        );
      },
    },

    regions: {
      list(options?: ZayRequestOptions) {
        return client.get<{ regions: RegionDTO[] }>("/admin/regions", options);
      },

      create(payload: CreateRegionInput, options?: ZayRequestOptions) {
        return client.post<{ region: RegionDTO }>("/admin/regions", payload, options);
      },
    },

    salesChannels: {
      list(options?: ZayRequestOptions) {
        return client.get<{ sales_channels: SalesChannelDTO[] }>(
          "/admin/sales-channels",
          options,
        );
      },

      create(payload: CreateSalesChannelInput, options?: ZayRequestOptions) {
        return client.post<{ sales_channel: SalesChannelDTO }>(
          "/admin/sales-channels",
          payload,
          options,
        );
      },
    },

    shipping: {
      listProfiles(options?: ZayRequestOptions) {
        return client.get<{ shipping_profiles: ShippingProfileDTO[] }>(
          "/admin/shipping-profiles",
          options,
        );
      },

      createProfile(payload: CreateShippingProfileInput, options?: ZayRequestOptions) {
        return client.post<{ shipping_profile: ShippingProfileDTO }>(
          "/admin/shipping-profiles",
          payload,
          options,
        );
      },

      listFulfillmentSets(options?: ZayRequestOptions) {
        return client.get<{ fulfillment_sets: FulfillmentSetDTO[] }>(
          "/admin/fulfillment-sets",
          options,
        );
      },

      createFulfillmentSet(
        payload: CreateFulfillmentSetInput,
        options?: ZayRequestOptions,
      ) {
        return client.post<{ fulfillment_set: FulfillmentSetDTO }>(
          "/admin/fulfillment-sets",
          payload,
          options,
        );
      },

      createServiceZone(
        fulfillmentSetId: string,
        payload: CreateServiceZoneInput,
        options?: ZayRequestOptions,
      ) {
        return client.post<{ service_zone: ServiceZoneDTO }>(
          `/admin/fulfillment-sets/${encodeURIComponent(fulfillmentSetId)}/service-zones`,
          payload,
          options,
        );
      },

      listOptions(options?: ZayRequestOptions) {
        return client.get<{ shipping_options: ShippingOptionDTO[] }>(
          "/admin/shipping-options",
          options,
        );
      },

      createOption(payload: CreateShippingOptionInput, options?: ZayRequestOptions) {
        return client.post<{ shipping_option: ShippingOptionDTO }>(
          "/admin/shipping-options",
          payload,
          options,
        );
      },
    },

    taxes: {
      listRegions(options?: ZayRequestOptions) {
        return client.get<{ tax_regions: TaxRegionDTO[] }>("/admin/tax-regions", options);
      },

      createRegion(payload: CreateTaxRegionInput, options?: ZayRequestOptions) {
        return client.post<{ tax_region: TaxRegionDTO }>(
          "/admin/tax-regions",
          payload,
          options,
        );
      },

      createRate(
        regionId: string,
        payload: CreateTaxRateInput,
        options?: ZayRequestOptions,
      ) {
        return client.post<{ tax_rate: TaxRateDTO }>(
          `/admin/tax-regions/${encodeURIComponent(regionId)}/rates`,
          payload,
          options,
        );
      },
    },

    users: {
      list(options?: ZayRequestOptions) {
        return client.get<{ users: StaffUserDTO[]; count: number }>(
          "/admin/users",
          options,
        );
      },

      updateRoles(
        userId: string,
        payload: UpdateUserRolesInput,
        options?: ZayRequestOptions,
      ) {
        return client.patch<{ user: StaffUserDTO }>(
          `/admin/users/${encodeURIComponent(userId)}/roles`,
          payload,
          options,
        );
      },
    },

    invites: {
      list(options?: ZayRequestOptions) {
        return client.get<{ invites: StaffInviteDTO[]; count: number }>(
          "/admin/invites",
          options,
        );
      },

      create(payload: CreateInviteInput, options?: ZayRequestOptions) {
        return client.post<{ invite: StaffInviteDTO }>(
          "/admin/invites",
          payload,
          options,
        );
      },

      delete(id: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/admin/invites/${encodeURIComponent(id)}`,
          options,
        );
      },
    },

    apiKeys: {
      list(options?: ZayRequestOptions) {
        return client.get<{ api_keys: ApiKeyDTO[] }>("/admin/api-keys", options);
      },

      create(payload: CreateApiKeyInput, options?: ZayRequestOptions) {
        return client.post<{ api_key: ApiKeyDTO }>("/admin/api-keys", payload, options);
      },

      revoke(id: string, options?: ZayRequestOptions) {
        return client.post<{ api_key: ApiKeyDTO }>(
          `/admin/api-keys/${encodeURIComponent(id)}/revoke`,
          undefined,
          options,
        );
      },
    },

    webhooks: {
      list(options?: ZayRequestOptions) {
        return client.get<{ webhooks: WebhookEndpointDTO[]; count: number }>(
          "/admin/webhooks",
          options,
        );
      },

      create(payload: CreateWebhookInput, options?: ZayRequestOptions) {
        return client.post<{ webhook: WebhookEndpointDTO }>(
          "/admin/webhooks",
          payload,
          options,
        );
      },

      delete(id: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/admin/webhooks/${encodeURIComponent(id)}`,
          options,
        );
      },
    },

    outbox: {
      list(
        params: { limit?: number; offset?: number; status?: OutboxStatus } = {},
        options?: ZayRequestOptions,
      ) {
        return client.get<{
          events: OutboxEventDTO[];
          count: number;
          limit: number;
          offset: number;
        }>("/admin/outbox", {
          ...options,
          query: {
            limit: params.limit,
            offset: params.offset,
            status: params.status,
            ...options?.query,
          },
        });
      },

      flush(options?: ZayRequestOptions) {
        return client.post<{
          flushed: boolean;
          processed: number;
          delivered: number;
          failed: number;
        }>("/admin/outbox/flush", undefined, options);
      },
    },

    queues: {
      stats(options?: ZayRequestOptions) {
        return client.get<{
          queues: { webhooks: QueueStatsDTO; cron: QueueStatsDTO };
        }>("/admin/queues/stats", options);
      },

      listFailedWebhooks(params: { limit?: number } = {}, options?: ZayRequestOptions) {
        return client.get<{
          mode: "bullmq" | "memory";
          jobs: DeadLetterWebhookJobDTO[];
          count: number;
        }>("/admin/queues/webhooks/failed", {
          ...options,
          query: { limit: params.limit, ...options?.query },
        });
      },

      retryFailedWebhook(jobId: string, options?: ZayRequestOptions) {
        return client.post<{ jobId: string; retried: boolean }>(
          `/admin/queues/webhooks/failed/${encodeURIComponent(jobId)}/retry`,
          undefined,
          options,
        );
      },

      removeFailedWebhook(jobId: string, options?: ZayRequestOptions) {
        return client.delete<{ jobId: string; removed: boolean }>(
          `/admin/queues/webhooks/failed/${encodeURIComponent(jobId)}`,
          options,
        );
      },
    },

    uploads: {
      upload(file: Blob, folder = "products", options?: ZayRequestOptions) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("folder", folder);
        return client.post<{ file: UploadedFileDTO }>("/admin/uploads", formData, options);
      },
    },

    settings: {
      retrieveStore(options?: ZayRequestOptions) {
        return client.get<{ store: StoreSettingsDTO }>("/admin/store", options);
      },

      updateStore(payload: UpdateStoreInput, options?: ZayRequestOptions) {
        return client.patch<{ store: StoreSettingsDTO }>(
          "/admin/store",
          payload,
          options,
        );
      },
    },

    workflows: {
      listExecutions(params: { limit?: number } = {}, options?: ZayRequestOptions) {
        return client.get<{ executions: WorkflowExecutionDTO[]; count: number }>(
          "/admin/workflows/executions",
          { ...options, query: { limit: params.limit, ...options?.query } },
        );
      },

      retrieveExecution(id: string, options?: ZayRequestOptions) {
        return client.get<{ execution: WorkflowExecutionDTO }>(
          `/admin/workflows/executions/${encodeURIComponent(id)}`,
          options,
        );
      },

      compensateExecution(id: string, options?: ZayRequestOptions) {
        return client.post<{ execution: WorkflowExecutionDTO }>(
          `/admin/workflows/executions/${encodeURIComponent(id)}/compensate`,
          undefined,
          options,
        );
      },
    },
  };
}

export type AdminNamespace = ReturnType<typeof createAdminNamespace>;
