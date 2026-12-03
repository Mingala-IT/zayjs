import type {
  CreateFulfillmentSetInput,
  CreateInviteInput,
  CreateServiceZoneInput,
  CreateShippingOptionInput,
  CreateShippingProfileInput,
  CreateTaxRateInput,
  CreateTaxRegionInput,
  FulfillmentSetDTO,
  ServiceZoneDTO,
  ShippingOptionDTO,
  ShippingProfileDTO,
  StaffInviteDTO,
  StaffUserDTO,
  TaxRateDTO,
  TaxRegionDTO,
  UpdateTaxRegionInput,
} from "@zay/types";
import { adminFetch } from "@/shared/api/client";
import type { DeleteResponse } from "@/shared/api/types";

export const operationsApi = {
  // Team Users & Invites
  listUsers() {
    return adminFetch<{ users: StaffUserDTO[]; count: number }>("/admin/users");
  },

  updateUserRoles(id: string, roleIds: string[]) {
    return adminFetch<{ user: StaffUserDTO }>(`/admin/users/${id}/roles`, {
      method: "PATCH",
      body: JSON.stringify({ roleIds }),
    });
  },

  deleteUser(id: string) {
    return adminFetch<DeleteResponse>(`/admin/users/${id}`, { method: "DELETE" });
  },

  listInvites() {
    return adminFetch<{ invites: StaffInviteDTO[]; count: number }>("/admin/invites");
  },

  createInvite(payload: CreateInviteInput) {
    return adminFetch<{ invite: StaffInviteDTO }>("/admin/invites", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  deleteInvite(id: string) {
    return adminFetch<DeleteResponse>(`/admin/invites/${id}`, { method: "DELETE" });
  },

  // Tax Regions & Rates
  listTaxRegions() {
    return adminFetch<{ tax_regions: TaxRegionDTO[]; count: number }>(
      "/admin/tax-regions",
    );
  },

  createTaxRegion(payload: CreateTaxRegionInput) {
    return adminFetch<{ tax_region: TaxRegionDTO }>("/admin/tax-regions", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateTaxRegion(id: string, payload: UpdateTaxRegionInput) {
    return adminFetch<{ tax_region: TaxRegionDTO }>(`/admin/tax-regions/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteTaxRegion(id: string) {
    return adminFetch<DeleteResponse>(`/admin/tax-regions/${id}`, { method: "DELETE" });
  },

  createTaxRate(regionId: string, payload: CreateTaxRateInput) {
    return adminFetch<{ tax_rate: TaxRateDTO }>(`/admin/tax-regions/${regionId}/rates`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  deleteTaxRate(regionId: string, rateId: string) {
    return adminFetch<DeleteResponse>(
      `/admin/tax-regions/${regionId}/rates/${rateId}`,
      { method: "DELETE" },
    );
  },

  // Shipping Profiles, Fulfillment Sets, Service Zones & Shipping Options
  listShippingProfiles() {
    return adminFetch<{ shipping_profiles: ShippingProfileDTO[]; count: number }>(
      "/admin/shipping-profiles",
    );
  },

  createShippingProfile(payload: CreateShippingProfileInput) {
    return adminFetch<{ shipping_profile: ShippingProfileDTO }>(
      "/admin/shipping-profiles",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
  },

  deleteShippingProfile(id: string) {
    return adminFetch<DeleteResponse>(`/admin/shipping-profiles/${id}`, {
      method: "DELETE",
    });
  },

  listFulfillmentSets() {
    return adminFetch<{ fulfillment_sets: FulfillmentSetDTO[]; count: number }>(
      "/admin/fulfillment-sets",
    );
  },

  createFulfillmentSet(
    payload: CreateFulfillmentSetInput & { stockLocationId?: string },
  ) {
    return adminFetch<{ fulfillment_set: FulfillmentSetDTO }>("/admin/fulfillment-sets", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  deleteFulfillmentSet(id: string) {
    return adminFetch<DeleteResponse>(`/admin/fulfillment-sets/${id}`, {
      method: "DELETE",
    });
  },

  createServiceZone(fulfillmentSetId: string, payload: CreateServiceZoneInput) {
    return adminFetch<{ service_zone: ServiceZoneDTO }>(
      `/admin/fulfillment-sets/${fulfillmentSetId}/service-zones`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
  },

  deleteServiceZone(fulfillmentSetId: string, zoneId: string) {
    return adminFetch<DeleteResponse>(
      `/admin/fulfillment-sets/${fulfillmentSetId}/service-zones/${zoneId}`,
      { method: "DELETE" },
    );
  },

  createShippingOption(payload: CreateShippingOptionInput) {
    return adminFetch<{ shipping_option: ShippingOptionDTO }>(
      "/admin/shipping-options",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
  },

  deleteShippingOption(id: string) {
    return adminFetch<DeleteResponse>(`/admin/shipping-options/${id}`, {
      method: "DELETE",
    });
  },
};
