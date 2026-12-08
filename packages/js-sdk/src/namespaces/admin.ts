import type {
  ApiKeyDTO,
  CampaignDTO,
  CreateApiKeyInput,
  CreateCampaignInput,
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
  CreateRefundReasonInput,
  CreateRegionInput,
  CreateReturnReasonInput,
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
  CustomerGroupDTO,
  DraftOrderDTO,
  FulfillmentDTO,
  FulfillmentSetDTO,
  InventoryItemDTO,
  OrderClaimDTO,
  OrderDTO,
  OrderEventDTO,
  OrderExchangeDTO,
  OutboxEventDTO,
  OutboxStatus,
  PriceListDTO,
  ProductCategoryDTO,
  ProductCollectionDTO,
  ProductDTO,
  ProductTagDTO,
  ProductTypeDTO,
  ProductVariantDTO,
  PromotionDTO,
  RefundReasonDTO,
  RegionDTO,
  ReservationItemDTO,
  ReturnReasonDTO,
  RoleDefinition,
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
  UpdateTaxRegionInput,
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

export interface ApiKeyWithChannelsDTO extends ApiKeyDTO {
  salesChannelIds?: string[];
}

export type PublicWebhookDTO = Omit<WebhookEndpointDTO, "secret">;

export interface KernelMetaDTO {
  framework: string;
  version: string;
  persistence: string;
  authEnabled?: boolean;
  plugins: Array<{ name: string; version: string }>;
  providers: Record<string, string[]>;
  permissions: Array<{ key: string; description: string }>;
  links: Array<{ tableName: string }>;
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
        params: {
          q?: string;
          status?: string;
          sales_channel_id?: string;
          currency_code?: string;
          limit?: number;
          offset?: number;
        } = {},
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

      create(
        payload: CreateProductInput & { autoCreateInventory?: boolean },
        options?: ZayRequestOptions,
      ) {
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

      addVariant(
        productId: string,
        payload: {
          title: string;
          sku: string | null;
          prices: Array<{ currencyCode: string; amount: number }>;
        },
        options?: ZayRequestOptions,
      ) {
        return client.post<{ variant: ProductVariantDTO }>(
          `/admin/products/${encodeURIComponent(productId)}/variants`,
          payload,
          options,
        );
      },

      replaceVariantPrices(
        productId: string,
        variantId: string,
        payload: { prices: Array<{ currencyCode: string; amount: number }> },
        options?: ZayRequestOptions,
      ) {
        return client.put<Record<string, unknown>>(
          `/admin/products/${encodeURIComponent(productId)}/variants/${encodeURIComponent(variantId)}/prices`,
          payload,
          options,
        );
      },
    },

    collections: {
      list(
        params: { q?: string; limit?: number; offset?: number } = {},
        options?: ZayRequestOptions,
      ) {
        return client.get<{ collections: ProductCollectionDTO[]; count: number }>(
          "/admin/collections",
          { ...options, query: { ...params, ...options?.query } },
        );
      },

      create(payload: CreateProductCollectionInput, options?: ZayRequestOptions) {
        return client.post<{ collection: ProductCollectionDTO }>(
          "/admin/collections",
          payload,
          options,
        );
      },

      update(
        id: string,
        payload: Partial<CreateProductCollectionInput>,
        options?: ZayRequestOptions,
      ) {
        return client.patch<{ collection: ProductCollectionDTO }>(
          `/admin/collections/${encodeURIComponent(id)}`,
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
      list(
        params: { q?: string; limit?: number; offset?: number } = {},
        options?: ZayRequestOptions,
      ) {
        return client.get<{ product_categories: ProductCategoryDTO[]; count: number }>(
          "/admin/product-categories",
          { ...options, query: { ...params, ...options?.query } },
        );
      },

      create(payload: CreateProductCategoryInput, options?: ZayRequestOptions) {
        return client.post<{ product_category: ProductCategoryDTO }>(
          "/admin/product-categories",
          payload,
          options,
        );
      },

      update(
        id: string,
        payload: Partial<CreateProductCategoryInput>,
        options?: ZayRequestOptions,
      ) {
        return client.patch<{ product_category: ProductCategoryDTO }>(
          `/admin/product-categories/${encodeURIComponent(id)}`,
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
        params: {
          q?: string;
          status?: string;
          payment_status?: string;
          limit?: number;
          offset?: number;
        } = {},
        options?: ZayRequestOptions,
      ) {
        return client.get<{ orders: OrderDTO[]; count: number }>("/admin/orders", {
          ...options,
          query: { ...params, ...options?.query },
        });
      },

      retrieve(id: string, options?: ZayRequestOptions) {
        return client.get<{ order: OrderDTO }>(`/admin/orders/${encodeURIComponent(id)}`, options);
      },

      listEvents(id: string, options?: ZayRequestOptions) {
        return client.get<{ events: OrderEventDTO[]; count: number }>(
          `/admin/orders/${encodeURIComponent(id)}/events`,
          options,
        );
      },

      addNote(id: string, payload: { message: string }, options?: ZayRequestOptions) {
        return client.post<{ event: OrderEventDTO }>(
          `/admin/orders/${encodeURIComponent(id)}/notes`,
          payload,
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

      createFulfillment(
        id: string,
        payload: {
          providerId: string;
          locationId: string | null;
          items: Array<{ orderItemId: string; quantity: number }>;
        },
        options?: ZayRequestOptions,
      ) {
        return client.post<{ order: OrderDTO }>(
          `/admin/orders/${encodeURIComponent(id)}/fulfillments`,
          payload,
          options,
        );
      },

      shipFulfillment(
        orderId: string,
        fulfillmentId: string,
        payload: { trackingNumber?: string },
        options?: ZayRequestOptions,
      ) {
        return client.post<{ order: OrderDTO; fulfillment: FulfillmentDTO }>(
          `/admin/orders/${encodeURIComponent(orderId)}/fulfillments/${encodeURIComponent(fulfillmentId)}/ship`,
          payload,
          options,
        );
      },

      deliverFulfillment(orderId: string, fulfillmentId: string, options?: ZayRequestOptions) {
        return client.post<{ order: OrderDTO; fulfillment: FulfillmentDTO }>(
          `/admin/orders/${encodeURIComponent(orderId)}/fulfillments/${encodeURIComponent(fulfillmentId)}/deliver`,
          undefined,
          options,
        );
      },

      cancelFulfillment(orderId: string, fulfillmentId: string, options?: ZayRequestOptions) {
        return client.post<{ order: OrderDTO; fulfillment: FulfillmentDTO }>(
          `/admin/orders/${encodeURIComponent(orderId)}/fulfillments/${encodeURIComponent(fulfillmentId)}/cancel`,
          undefined,
          options,
        );
      },

      cancel(id: string, payload?: { reason?: string }, options?: ZayRequestOptions) {
        return client.post<{ order: OrderDTO }>(
          `/admin/orders/${encodeURIComponent(id)}/cancel`,
          payload,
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

      cancelExchange(orderId: string, exchangeId: string, options?: ZayRequestOptions) {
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

      createClaim(orderId: string, payload: CreateOrderClaimInput, options?: ZayRequestOptions) {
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
        return client.get<{ draft_orders: DraftOrderDTO[] }>("/admin/draft-orders", options);
      },

      create(payload: CreateDraftOrderInput, options?: ZayRequestOptions) {
        return client.post<{ draft_order: DraftOrderDTO }>("/admin/draft-orders", payload, options);
      },

      complete(id: string, options?: ZayRequestOptions) {
        return client.post<{ order: OrderDTO }>(
          `/admin/draft-orders/${encodeURIComponent(id)}/complete`,
          undefined,
          options,
        );
      },

      convert(id: string, options?: ZayRequestOptions) {
        return client.post<{ draft_order: DraftOrderDTO; order: OrderDTO }>(
          `/admin/draft-orders/${encodeURIComponent(id)}/convert`,
          undefined,
          options,
        );
      },

      cancel(id: string, options?: ZayRequestOptions) {
        return client.post<{ draft_order: DraftOrderDTO }>(
          `/admin/draft-orders/${encodeURIComponent(id)}/cancel`,
          undefined,
          options,
        );
      },

      delete(id: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/admin/draft-orders/${encodeURIComponent(id)}`,
          options,
        );
      },
    },

    customers: {
      list(
        params: { q?: string; limit?: number; offset?: number } = {},
        options?: ZayRequestOptions,
      ) {
        return client.get<{ customers: CustomerDTO[]; count: number }>("/admin/customers", {
          ...options,
          query: { ...params, ...options?.query },
        });
      },

      retrieve(id: string, options?: ZayRequestOptions) {
        return client.get<{ customer: CustomerDTO }>(
          `/admin/customers/${encodeURIComponent(id)}`,
          options,
        );
      },

      create(payload: CreateCustomerInput, options?: ZayRequestOptions) {
        return client.post<{ customer: CustomerDTO }>("/admin/customers", payload, options);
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

      listGroups(options?: ZayRequestOptions) {
        return client.get<{ customer_groups: CustomerGroupDTO[] }>(
          "/admin/customers/groups",
          options,
        );
      },

      createGroup(payload: { name: string }, options?: ZayRequestOptions) {
        return client.post<{ customer_group: CustomerGroupDTO }>(
          "/admin/customers/groups",
          payload,
          options,
        );
      },

      addGroupCustomers(groupId: string, payload: { add: string[] }, options?: ZayRequestOptions) {
        return client.post<Record<string, unknown>>(
          `/admin/customers/groups/${encodeURIComponent(groupId)}/customers`,
          payload,
          options,
        );
      },
    },

    inventory: {
      listItems(
        params: { q?: string; limit?: number; offset?: number } = {},
        options?: ZayRequestOptions,
      ) {
        return client.get<{ inventory_items: InventoryItemDTO[] }>("/admin/inventory-items", {
          ...options,
          query: { ...params, ...options?.query },
        });
      },

      createItem(
        payload: {
          sku: string | null;
          title: string | null;
          requiresShipping: boolean;
          variantId?: string;
        },
        options?: ZayRequestOptions,
      ) {
        return client.post<{ inventory_item: InventoryItemDTO }>(
          "/admin/inventory-items",
          payload,
          options,
        );
      },

      deleteItem(id: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/admin/inventory-items/${encodeURIComponent(id)}`,
          options,
        );
      },

      upsertLevel(
        itemId: string,
        payload: { locationId: string; stockedQuantity: number; incomingQuantity: number },
        options?: ZayRequestOptions,
      ) {
        return client.post<Record<string, unknown>>(
          `/admin/inventory-items/${encodeURIComponent(itemId)}/location-levels`,
          payload,
          options,
        );
      },

      adjustLevel(
        itemId: string,
        locationId: string,
        payload: { delta: number },
        options?: ZayRequestOptions,
      ) {
        return client.patch<Record<string, unknown>>(
          `/admin/inventory-items/${encodeURIComponent(itemId)}/location-levels/${encodeURIComponent(locationId)}`,
          payload,
          options,
        );
      },

      listReservations(options?: ZayRequestOptions) {
        return client.get<{ reservations: ReservationItemDTO[] }>("/admin/reservations", options);
      },

      createReservation(
        payload: {
          inventoryItemId: string;
          locationId: string;
          quantity: number;
          description: string | null;
          allowBackorder: boolean;
        },
        options?: ZayRequestOptions,
      ) {
        return client.post<Record<string, unknown>>("/admin/reservations", payload, options);
      },

      releaseReservation(id: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/admin/reservations/${encodeURIComponent(id)}`,
          options,
        );
      },

      listLocations(options?: ZayRequestOptions) {
        return client.get<{
          stock_locations: Array<StockLocationDTO & { salesChannelIds?: string[] }>;
        }>("/admin/stock-locations", options);
      },

      createLocation(payload: CreateStockLocationInput, options?: ZayRequestOptions) {
        return client.post<{ stock_location: StockLocationDTO }>(
          "/admin/stock-locations",
          payload,
          options,
        );
      },

      deleteLocation(id: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/admin/stock-locations/${encodeURIComponent(id)}`,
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
        return client.post<{ promotion: PromotionDTO }>("/admin/promotions", payload, options);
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

      retrieve(id: string, options?: ZayRequestOptions) {
        return client.get<{ price_list: PriceListDTO }>(
          `/admin/price-lists/${encodeURIComponent(id)}`,
          options,
        );
      },

      create(payload: CreatePriceListInput, options?: ZayRequestOptions) {
        return client.post<{ price_list: PriceListDTO }>("/admin/price-lists", payload, options);
      },

      update(id: string, payload: Partial<CreatePriceListInput>, options?: ZayRequestOptions) {
        return client.patch<{ price_list: PriceListDTO }>(
          `/admin/price-lists/${encodeURIComponent(id)}`,
          payload,
          options,
        );
      },

      addPrices(
        id: string,
        payload: { prices: Array<{ priceSetId: string; currencyCode: string; amount: number }> },
        options?: ZayRequestOptions,
      ) {
        return client.post<{ price_list: PriceListDTO }>(
          `/admin/price-lists/${encodeURIComponent(id)}/prices`,
          payload,
          options,
        );
      },

      delete(id: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/admin/price-lists/${encodeURIComponent(id)}`,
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

      update(id: string, payload: Partial<CreateRegionInput>, options?: ZayRequestOptions) {
        return client.patch<{ region: RegionDTO }>(
          `/admin/regions/${encodeURIComponent(id)}`,
          payload,
          options,
        );
      },

      delete(id: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/admin/regions/${encodeURIComponent(id)}`,
          options,
        );
      },
    },

    salesChannels: {
      list(options?: ZayRequestOptions) {
        return client.get<{ sales_channels: SalesChannelDTO[] }>("/admin/sales-channels", options);
      },

      create(payload: CreateSalesChannelInput, options?: ZayRequestOptions) {
        return client.post<{ sales_channel: SalesChannelDTO }>(
          "/admin/sales-channels",
          payload,
          options,
        );
      },

      delete(id: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/admin/sales-channels/${encodeURIComponent(id)}`,
          options,
        );
      },

      updateProducts(
        channelId: string,
        payload: { add?: string[]; remove?: string[] },
        options?: ZayRequestOptions,
      ) {
        return client.post<Record<string, unknown>>(
          `/admin/sales-channels/${encodeURIComponent(channelId)}/products`,
          payload,
          options,
        );
      },
    },

    shipping: {
      listProfiles(options?: ZayRequestOptions) {
        return client.get<{ shipping_profiles: ShippingProfileDTO[]; count: number }>(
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

      deleteProfile(id: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/admin/shipping-profiles/${encodeURIComponent(id)}`,
          options,
        );
      },

      listFulfillmentSets(options?: ZayRequestOptions) {
        return client.get<{ fulfillment_sets: FulfillmentSetDTO[]; count: number }>(
          "/admin/fulfillment-sets",
          options,
        );
      },

      createFulfillmentSet(
        payload: CreateFulfillmentSetInput & { stockLocationId?: string },
        options?: ZayRequestOptions,
      ) {
        return client.post<{ fulfillment_set: FulfillmentSetDTO }>(
          "/admin/fulfillment-sets",
          payload,
          options,
        );
      },

      deleteFulfillmentSet(id: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/admin/fulfillment-sets/${encodeURIComponent(id)}`,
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

      deleteServiceZone(fulfillmentSetId: string, zoneId: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/admin/fulfillment-sets/${encodeURIComponent(fulfillmentSetId)}/service-zones/${encodeURIComponent(zoneId)}`,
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

      deleteOption(id: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/admin/shipping-options/${encodeURIComponent(id)}`,
          options,
        );
      },
    },

    taxes: {
      listRegions(options?: ZayRequestOptions) {
        return client.get<{ tax_regions: TaxRegionDTO[]; count: number }>(
          "/admin/tax-regions",
          options,
        );
      },

      createRegion(payload: CreateTaxRegionInput, options?: ZayRequestOptions) {
        return client.post<{ tax_region: TaxRegionDTO }>("/admin/tax-regions", payload, options);
      },

      updateRegion(id: string, payload: UpdateTaxRegionInput, options?: ZayRequestOptions) {
        return client.patch<{ tax_region: TaxRegionDTO }>(
          `/admin/tax-regions/${encodeURIComponent(id)}`,
          payload,
          options,
        );
      },

      deleteRegion(id: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/admin/tax-regions/${encodeURIComponent(id)}`,
          options,
        );
      },

      createRate(regionId: string, payload: CreateTaxRateInput, options?: ZayRequestOptions) {
        return client.post<{ tax_rate: TaxRateDTO }>(
          `/admin/tax-regions/${encodeURIComponent(regionId)}/rates`,
          payload,
          options,
        );
      },

      deleteRate(regionId: string, rateId: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/admin/tax-regions/${encodeURIComponent(regionId)}/rates/${encodeURIComponent(rateId)}`,
          options,
        );
      },
    },

    users: {
      list(options?: ZayRequestOptions) {
        return client.get<{ users: StaffUserDTO[]; count: number }>("/admin/users", options);
      },

      updateRoles(userId: string, payload: UpdateUserRolesInput, options?: ZayRequestOptions) {
        return client.patch<{ user: StaffUserDTO }>(
          `/admin/users/${encodeURIComponent(userId)}/roles`,
          payload,
          options,
        );
      },

      delete(userId: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/admin/users/${encodeURIComponent(userId)}`,
          options,
        );
      },
    },

    rbac: {
      listRoles(options?: ZayRequestOptions) {
        return client.get<{ roles: RoleDefinition[] }>("/admin/rbac/roles", options);
      },

      listPermissions(options?: ZayRequestOptions) {
        return client.get<{ permissions: Array<{ key: string; description: string }> }>(
          "/admin/rbac/permissions",
          options,
        );
      },

      createRole(
        payload: { name: string; description: string; permissions: string[] },
        options?: ZayRequestOptions,
      ) {
        return client.post<{ role: RoleDefinition }>("/admin/rbac/roles", payload, options);
      },

      updateRole(
        id: string,
        payload: { name: string; description: string; permissions: string[] },
        options?: ZayRequestOptions,
      ) {
        return client.patch<{ role: RoleDefinition }>(
          `/admin/rbac/roles/${encodeURIComponent(id)}`,
          payload,
          options,
        );
      },

      deleteRole(id: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/admin/rbac/roles/${encodeURIComponent(id)}`,
          options,
        );
      },
    },

    invites: {
      list(options?: ZayRequestOptions) {
        return client.get<{ invites: StaffInviteDTO[]; count: number }>("/admin/invites", options);
      },

      create(payload: CreateInviteInput, options?: ZayRequestOptions) {
        return client.post<{ invite: StaffInviteDTO }>("/admin/invites", payload, options);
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
        return client.get<{ api_keys: ApiKeyWithChannelsDTO[] }>("/admin/api-keys", options);
      },

      create(payload: CreateApiKeyInput, options?: ZayRequestOptions) {
        return client.post<{ api_key: ApiKeyWithChannelsDTO }>("/admin/api-keys", payload, options);
      },

      revoke(id: string, options?: ZayRequestOptions) {
        return client.post<{ api_key: ApiKeyWithChannelsDTO }>(
          `/admin/api-keys/${encodeURIComponent(id)}/revoke`,
          undefined,
          options,
        );
      },

      updateSalesChannels(
        id: string,
        payload: { add: string[]; remove: string[] },
        options?: ZayRequestOptions,
      ) {
        return client.post<{ api_key: ApiKeyWithChannelsDTO }>(
          `/admin/api-keys/${encodeURIComponent(id)}/sales-channels`,
          payload,
          options,
        );
      },
    },

    webhooks: {
      list(options?: ZayRequestOptions) {
        return client.get<{ webhooks: PublicWebhookDTO[]; count: number }>(
          "/admin/webhooks",
          options,
        );
      },

      create(payload: CreateWebhookInput, options?: ZayRequestOptions) {
        return client.post<{ webhook: WebhookEndpointDTO }>("/admin/webhooks", payload, options);
      },

      update(
        id: string,
        payload: {
          url?: string;
          events?: string[];
          description?: string | null;
          isActive?: boolean;
        },
        options?: ZayRequestOptions,
      ) {
        return client.patch<{ webhook: PublicWebhookDTO }>(
          `/admin/webhooks/${encodeURIComponent(id)}`,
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
        return client.patch<{ store: StoreSettingsDTO }>("/admin/store", payload, options);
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

    kernel: {
      meta(options?: ZayRequestOptions) {
        return client.get<KernelMetaDTO>("/admin/kernel/meta", options);
      },
    },

    productTypes: {
      list(options?: ZayRequestOptions) {
        return client.get<{ product_types: ProductTypeDTO[] }>("/admin/product-types", options);
      },

      create(payload: { value: string }, options?: ZayRequestOptions) {
        return client.post<{ product_type: ProductTypeDTO }>(
          "/admin/product-types",
          payload,
          options,
        );
      },

      delete(id: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/admin/product-types/${encodeURIComponent(id)}`,
          options,
        );
      },
    },

    productTags: {
      list(options?: ZayRequestOptions) {
        return client.get<{ product_tags: ProductTagDTO[] }>("/admin/product-tags", options);
      },

      create(payload: { value: string }, options?: ZayRequestOptions) {
        return client.post<{ product_tag: ProductTagDTO }>("/admin/product-tags", payload, options);
      },

      delete(id: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/admin/product-tags/${encodeURIComponent(id)}`,
          options,
        );
      },
    },

    campaigns: {
      list(options?: ZayRequestOptions) {
        return client.get<{ campaigns: CampaignDTO[] }>("/admin/campaigns", options);
      },

      create(payload: CreateCampaignInput, options?: ZayRequestOptions) {
        return client.post<{ campaign: CampaignDTO }>("/admin/campaigns", payload, options);
      },

      delete(id: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/admin/campaigns/${encodeURIComponent(id)}`,
          options,
        );
      },
    },

    returnReasons: {
      list(options?: ZayRequestOptions) {
        return client.get<{ return_reasons: ReturnReasonDTO[] }>("/admin/return-reasons", options);
      },

      create(payload: CreateReturnReasonInput, options?: ZayRequestOptions) {
        return client.post<{ return_reason: ReturnReasonDTO }>(
          "/admin/return-reasons",
          payload,
          options,
        );
      },

      delete(id: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/admin/return-reasons/${encodeURIComponent(id)}`,
          options,
        );
      },
    },

    refundReasons: {
      list(options?: ZayRequestOptions) {
        return client.get<{ refund_reasons: RefundReasonDTO[] }>("/admin/refund-reasons", options);
      },

      create(payload: CreateRefundReasonInput, options?: ZayRequestOptions) {
        return client.post<{ refund_reason: RefundReasonDTO }>(
          "/admin/refund-reasons",
          payload,
          options,
        );
      },

      delete(id: string, options?: ZayRequestOptions) {
        return client.delete<{ id: string; deleted: boolean }>(
          `/admin/refund-reasons/${encodeURIComponent(id)}`,
          options,
        );
      },
    },
  };
}

export type AdminNamespace = ReturnType<typeof createAdminNamespace>;
