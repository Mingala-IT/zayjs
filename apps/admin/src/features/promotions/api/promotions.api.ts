import type { PromotionStatus, PromotionValueType } from "@zay/types";
import { adminSdk } from "@/shared/api/client";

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
    return adminSdk.admin.promotions.list();
  },

  create(payload: UpsertPromotionPayload) {
    return adminSdk.admin.promotions.create(payload);
  },

  update(id: string, payload: Partial<UpsertPromotionPayload>) {
    return adminSdk.admin.promotions.update(id, payload);
  },

  delete(id: string) {
    return adminSdk.admin.promotions.delete(id);
  },
};
