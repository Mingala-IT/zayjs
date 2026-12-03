import type {
  CampaignDTO,
  CreateCampaignInput,
  CreateDraftOrderInput,
  CreateRefundReasonInput,
  CreateReturnReasonInput,
  DraftOrderDTO,
  OrderDTO,
  ProductTagDTO,
  ProductTypeDTO,
  RefundReasonDTO,
  ReturnReasonDTO,
} from "@zay/types";
import { adminFetch } from "@/shared/api/client";
import type { DeleteResponse } from "@/shared/api/types";

export const medusaParityApi = {
  // Product Types & Tags
  listProductTypes() {
    return adminFetch<{ product_types: ProductTypeDTO[] }>("/admin/product-types");
  },
  createProductType(value: string) {
    return adminFetch<{ product_type: ProductTypeDTO }>("/admin/product-types", {
      method: "POST",
      body: JSON.stringify({ value }),
    });
  },
  deleteProductType(id: string) {
    return adminFetch<DeleteResponse>(`/admin/product-types/${id}`, { method: "DELETE" });
  },

  listProductTags() {
    return adminFetch<{ product_tags: ProductTagDTO[] }>("/admin/product-tags");
  },
  createProductTag(value: string) {
    return adminFetch<{ product_tag: ProductTagDTO }>("/admin/product-tags", {
      method: "POST",
      body: JSON.stringify({ value }),
    });
  },
  deleteProductTag(id: string) {
    return adminFetch<DeleteResponse>(`/admin/product-tags/${id}`, { method: "DELETE" });
  },

  // Campaigns
  listCampaigns() {
    return adminFetch<{ campaigns: CampaignDTO[] }>("/admin/campaigns");
  },
  createCampaign(payload: CreateCampaignInput) {
    return adminFetch<{ campaign: CampaignDTO }>("/admin/campaigns", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  deleteCampaign(id: string) {
    return adminFetch<DeleteResponse>(`/admin/campaigns/${id}`, { method: "DELETE" });
  },

  // Draft Orders
  listDraftOrders() {
    return adminFetch<{ draft_orders: DraftOrderDTO[] }>("/admin/draft-orders");
  },
  createDraftOrder(payload: CreateDraftOrderInput) {
    return adminFetch<{ draft_order: DraftOrderDTO }>("/admin/draft-orders", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  convertDraftOrder(id: string) {
    return adminFetch<{ draft_order: DraftOrderDTO; order: OrderDTO }>(
      `/admin/draft-orders/${id}/convert`,
      { method: "POST" },
    );
  },
  cancelDraftOrder(id: string) {
    return adminFetch<{ draft_order: DraftOrderDTO }>(`/admin/draft-orders/${id}/cancel`, {
      method: "POST",
    });
  },
  deleteDraftOrder(id: string) {
    return adminFetch<DeleteResponse>(`/admin/draft-orders/${id}`, { method: "DELETE" });
  },

  // Return & Refund Reasons
  listReturnReasons() {
    return adminFetch<{ return_reasons: ReturnReasonDTO[] }>("/admin/return-reasons");
  },
  createReturnReason(payload: CreateReturnReasonInput) {
    return adminFetch<{ return_reason: ReturnReasonDTO }>("/admin/return-reasons", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  deleteReturnReason(id: string) {
    return adminFetch<DeleteResponse>(`/admin/return-reasons/${id}`, {
      method: "DELETE",
    });
  },

  listRefundReasons() {
    return adminFetch<{ refund_reasons: RefundReasonDTO[] }>("/admin/refund-reasons");
  },
  createRefundReason(payload: CreateRefundReasonInput) {
    return adminFetch<{ refund_reason: RefundReasonDTO }>("/admin/refund-reasons", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  deleteRefundReason(id: string) {
    return adminFetch<DeleteResponse>(`/admin/refund-reasons/${id}`, {
      method: "DELETE",
    });
  },
};
