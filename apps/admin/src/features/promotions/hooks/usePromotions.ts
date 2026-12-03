import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PromotionDTO } from "@zay/types";
import { useToast } from "@zay/ui";
import { queryKeys } from "@/shared/api/query-keys";
import { getErrorMessage } from "@/shared/lib/format";
import {
  promotionsApi,
  type UpsertPromotionPayload,
} from "../api/promotions.api";

export function usePromotionsList() {
  return useQuery({
    queryKey: queryKeys.promotions.all(),
    queryFn: promotionsApi.list,
  });
}

export function usePromotionMutations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const saveMutation = useMutation({
    mutationFn: (vars: { id?: string; payload: UpsertPromotionPayload }) =>
      vars.id
        ? promotionsApi.update(vars.id, vars.payload)
        : promotionsApi.create(vars.payload),
    onSuccess: (_, vars) => {
      toast({
        type: "success",
        title: vars.id ? "Promotion saved" : "Promotion created",
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.promotions.all() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Save failed", description: getErrorMessage(err) }),
  });

  const toggleMutation = useMutation({
    mutationFn: (promo: PromotionDTO) =>
      promotionsApi.update(promo.id, {
        status: promo.status === "active" ? "inactive" : "active",
      }),
    onSuccess: () => {
      toast({ type: "success", title: "Status updated" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.promotions.all() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Update failed", description: getErrorMessage(err) }),
  });

  const deleteMutation = useMutation({
    mutationFn: promotionsApi.delete,
    onSuccess: () => {
      toast({ type: "success", title: "Promotion deleted" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.promotions.all() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Delete failed", description: getErrorMessage(err) }),
  });

  return { saveMutation, toggleMutation, deleteMutation };
}
