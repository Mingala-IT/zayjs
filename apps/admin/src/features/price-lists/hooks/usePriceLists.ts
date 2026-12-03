import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PriceListStatus } from "@zay/types";
import { useToast } from "@zay/ui";
import { queryKeys } from "@/shared/api/query-keys";
import { getErrorMessage } from "@/shared/lib/format";
import { priceListsApi } from "../api/price-lists.api";

export function usePriceLists() {
  return useQuery({
    queryKey: queryKeys.priceLists.all(),
    queryFn: priceListsApi.list,
  });
}

export function usePriceListDetail(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.priceLists.detail(id ?? ""),
    queryFn: () => priceListsApi.retrieve(id!),
    enabled: Boolean(id),
  });
}

export function useCreatePriceList() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: priceListsApi.create,
    onSuccess: () => {
      toast({ type: "success", title: "Price list created" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.priceLists.all() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Create failed", description: getErrorMessage(err) }),
  });
}

export function usePriceListDetailActions(id: string) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const addPriceMutation = useMutation({
    mutationFn: (
      prices: Array<{ priceSetId: string; currencyCode: string; amount: number }>,
    ) => priceListsApi.addPrices(id, prices),
    onSuccess: () => {
      toast({ type: "success", title: "Price added" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.priceLists.detail(id) });
    },
    onError: (err) =>
      toast({ type: "error", title: "Add price failed", description: getErrorMessage(err) }),
  });

  const updateStatusMutation = useMutation({
    mutationFn: (status: PriceListStatus) => priceListsApi.updateStatus(id, status),
    onSuccess: () => {
      toast({ type: "success", title: "Status updated" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.priceLists.all() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.priceLists.detail(id) });
    },
    onError: (err) =>
      toast({ type: "error", title: "Update failed", description: getErrorMessage(err) }),
  });

  const deleteMutation = useMutation({
    mutationFn: () => priceListsApi.delete(id),
    onSuccess: () => {
      toast({ type: "success", title: "Price list deleted" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.priceLists.all() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Delete failed", description: getErrorMessage(err) }),
  });

  return { addPriceMutation, updateStatusMutation, deleteMutation };
}
