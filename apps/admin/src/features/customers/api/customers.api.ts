import type { CustomerDTO, CustomerGroupDTO } from "@zay/types";
import { adminFetch, buildQueryString } from "@/shared/api/client";
import type { DeleteResponse } from "@/shared/api/types";

export const customersApi = {
  list(params: { q?: string; limit?: number; offset?: number } = {}) {
    const qs = buildQueryString({
      limit: params.limit ?? 20,
      offset: params.offset ?? 0,
      q: params.q,
    });
    return adminFetch<{ customers: CustomerDTO[]; count: number }>(
      `/admin/customers${qs}`,
    );
  },

  retrieve(id: string) {
    return adminFetch<{ customer: CustomerDTO }>(`/admin/customers/${id}`);
  },

  create(payload: {
    email: string;
    firstName: string | null;
    lastName: string | null;
    phone: string | null;
    companyName: string | null;
  }) {
    return adminFetch<{ customer: CustomerDTO }>("/admin/customers", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  update(
    id: string,
    payload: {
      firstName: string | null;
      lastName: string | null;
      phone: string | null;
      companyName: string | null;
    },
  ) {
    return adminFetch<{ customer: CustomerDTO }>(`/admin/customers/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  delete(id: string) {
    return adminFetch<DeleteResponse>(`/admin/customers/${id}`, { method: "DELETE" });
  },

  addAddress(
    customerId: string,
    payload: {
      addressName: string | null;
      address1: string;
      city: string;
      countryCode: string;
      postalCode: string | null;
      isDefaultShipping: boolean;
    },
  ) {
    return adminFetch(`/admin/customers/${customerId}/addresses`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  listGroups() {
    return adminFetch<{ customer_groups: CustomerGroupDTO[] }>("/admin/customers/groups");
  },

  createGroup(name: string) {
    return adminFetch<{ customer_group: CustomerGroupDTO }>("/admin/customers/groups", {
      method: "POST",
      body: JSON.stringify({ name }),
    });
  },

  assignToGroup(groupId: string, customerIds: string[]) {
    return adminFetch(`/admin/customers/groups/${groupId}/customers`, {
      method: "POST",
      body: JSON.stringify({ add: customerIds }),
    });
  },
};
