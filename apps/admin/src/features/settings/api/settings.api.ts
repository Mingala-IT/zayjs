import type {
  ApiKeyDTO,
  ApiKeyType,
  OutboxEventDTO,
  RegionDTO,
  RoleDefinition,
  SalesChannelDTO,
  StockLocationDTO,
  StoreSettingsDTO,
  WebhookEndpointDTO,
  WorkflowExecutionDTO,
} from "@zay/types";
import { adminFetch } from "@/shared/api/client";
import type { DeleteResponse, KernelMetaResponse } from "@/shared/api/types";

export interface ApiKeyWithChannelsDTO extends ApiKeyDTO {
  salesChannelIds?: string[];
}

export type PublicWebhookDTO = Omit<WebhookEndpointDTO, "secret">;

export const settingsApi = {
  getStore() {
    return adminFetch<{ store: StoreSettingsDTO }>("/admin/store");
  },

  updateStore(payload: {
    name: string;
    defaultCurrencyCode: string;
    supportedCurrencyCodes: string[];
    defaultRegionId: string | null;
    defaultSalesChannelId: string | null;
    defaultLocationId: string | null;
  }) {
    return adminFetch<{ store: StoreSettingsDTO }>("/admin/store", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  listRegions() {
    return adminFetch<{ regions: RegionDTO[] }>("/admin/regions");
  },

  createRegion(payload: {
    name: string;
    currencyCode: string;
    taxInclusive: boolean;
    automaticTaxes: boolean;
    countries: Array<{ iso2: string; name: string; displayName: string }>;
  }) {
    return adminFetch<{ region: RegionDTO }>("/admin/regions", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateRegion(
    id: string,
    payload: {
      name: string;
      currencyCode: string;
      taxInclusive: boolean;
      automaticTaxes: boolean;
      countries: Array<{ iso2: string; name: string; displayName: string }>;
    },
  ) {
    return adminFetch<{ region: RegionDTO }>(`/admin/regions/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteRegion(id: string) {
    return adminFetch<DeleteResponse>(`/admin/regions/${id}`, { method: "DELETE" });
  },

  listSalesChannels() {
    return adminFetch<{ sales_channels: SalesChannelDTO[] }>("/admin/sales-channels");
  },

  createSalesChannel(payload: {
    name: string;
    description: string | null;
    isDefault: boolean;
  }) {
    return adminFetch<{ sales_channel: SalesChannelDTO }>("/admin/sales-channels", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  deleteSalesChannel(id: string) {
    return adminFetch<DeleteResponse>(`/admin/sales-channels/${id}`, {
      method: "DELETE",
    });
  },

  linkProductToChannel(channelId: string, productId: string) {
    return adminFetch(`/admin/sales-channels/${channelId}/products`, {
      method: "POST",
      body: JSON.stringify({ add: [productId] }),
    });
  },

  listLocations() {
    return adminFetch<{ stock_locations: StockLocationDTO[] }>("/admin/stock-locations");
  },

  createLocation(payload: {
    name: string;
    address: { address1: string; city: string; countryCode: string } | null;
  }) {
    return adminFetch<{ stock_location: StockLocationDTO }>("/admin/stock-locations", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  deleteLocation(id: string) {
    return adminFetch<DeleteResponse>(`/admin/stock-locations/${id}`, {
      method: "DELETE",
    });
  },

  linkChannelToLocation(locationId: string, channelId: string) {
    return adminFetch(`/admin/stock-locations/${locationId}/sales-channels`, {
      method: "POST",
      body: JSON.stringify({ add: [channelId] }),
    });
  },

  listRoles() {
    return adminFetch<{ roles: RoleDefinition[] }>("/admin/rbac/roles");
  },

  listPermissions() {
    return adminFetch<{ permissions: Array<{ key: string; description: string }> }>(
      "/admin/rbac/permissions",
    );
  },

  createRole(payload: { name: string; description: string; permissions: string[] }) {
    return adminFetch<{ role: RoleDefinition }>("/admin/rbac/roles", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateRole(
    id: string,
    payload: { name: string; description: string; permissions: string[] },
  ) {
    return adminFetch<{ role: RoleDefinition }>(`/admin/rbac/roles/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteRole(id: string) {
    return adminFetch<DeleteResponse>(`/admin/rbac/roles/${id}`, { method: "DELETE" });
  },

  listApiKeys() {
    return adminFetch<{ api_keys: ApiKeyWithChannelsDTO[] }>("/admin/api-keys");
  },

  createApiKey(payload: { title: string; type: ApiKeyType }) {
    return adminFetch<{ api_key: ApiKeyWithChannelsDTO }>("/admin/api-keys", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  revokeApiKey(id: string) {
    return adminFetch<{ api_key: ApiKeyWithChannelsDTO }>(`/admin/api-keys/${id}/revoke`, {
      method: "POST",
    });
  },

  syncApiKeyChannels(id: string, payload: { add: string[]; remove: string[] }) {
    return adminFetch<{ api_key: ApiKeyWithChannelsDTO }>(
      `/admin/api-keys/${id}/sales-channels`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
  },

  listWebhooks() {
    return adminFetch<{ webhooks: PublicWebhookDTO[]; count: number }>("/admin/webhooks");
  },

  createWebhook(payload: {
    url: string;
    events: string[];
    description?: string | null;
    isActive?: boolean;
  }) {
    return adminFetch<{ webhook: WebhookEndpointDTO }>("/admin/webhooks", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateWebhook(
    id: string,
    payload: {
      url?: string;
      events?: string[];
      description?: string | null;
      isActive?: boolean;
    },
  ) {
    return adminFetch<{ webhook: PublicWebhookDTO }>(`/admin/webhooks/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteWebhook(id: string) {
    return adminFetch<DeleteResponse>(`/admin/webhooks/${id}`, { method: "DELETE" });
  },

  listOutbox(limit = 50) {
    return adminFetch<{ events: OutboxEventDTO[]; count: number }>(
      `/admin/outbox?limit=${limit}`,
    );
  },

  flushOutbox() {
    return adminFetch<{
      flushed: boolean;
      processed: number;
      delivered: number;
      failed: number;
    }>("/admin/outbox/flush", { method: "POST" });
  },

  listWorkflowExecutions(limit = 50) {
    return adminFetch<{ executions: WorkflowExecutionDTO[]; count: number }>(
      `/admin/workflows/executions?limit=${limit}`,
    );
  },

  getKernelMeta() {
    return adminFetch<KernelMetaResponse>("/admin/kernel/meta");
  },
};
