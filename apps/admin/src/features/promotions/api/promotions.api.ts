import type {
  PromotionDTO,
  PromotionStatus,
  PromotionValueType,
} from "@zay/types";
import { adminFetch } from "@/shared/api/client";
import type { DeleteResponse } from "@/shared/api/types";

export interface UpsertPromotionPayload {
  code: string;
  valueType: PromotionValueType;
  value: number;
  currencyCode: string | null;
  status: PromotionStatus;
  usageLimit: number | null;
}

export const promotionsApi = {
  list() {
    return adminFetch<{ promotions: PromotionDTO[] }>("/admin/promotions");
  },

  create(payload: UpsertPromotionPayload) {
    return adminFetch<{ promotion: PromotionDTO }>("/admin/promotions", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  update(id: string, payload: Partial<UpsertPromotionPayload>) {
    return adminFetch<{ promotion: PromotionDTO }>(`/admin/promotions/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  delete(id: string) {
    return adminFetch<DeleteResponse>(`/admin/promotions/${id}`, { method: "DELETE" });
  },
};
