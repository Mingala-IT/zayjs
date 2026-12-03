import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  CreateCampaignInput,
  CreateDraftOrderInput,
  CreateRefundReasonInput,
  CreateReturnReasonInput,
} from "@zay/types";
import { useToast } from "@zay/ui";
import { queryKeys } from "@/shared/api/query-keys";
import { getErrorMessage } from "@/shared/lib/format";
import { medusaParityApi } from "../api/parity.api";

export function useProductTypesAndTags() {
  const typesQuery = useQuery({
    queryKey: queryKeys.settings.productTypes(),
    queryFn: medusaParityApi.listProductTypes,
  });
  const tagsQuery = useQuery({
    queryKey: queryKeys.settings.productTags(),
    queryFn: medusaParityApi.listProductTags,
  });
  return { typesQuery, tagsQuery };
}

export function useCatalogTaxonomyMutations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createType = useMutation({
    mutationFn: medusaParityApi.createProductType,
    onSuccess: () => {
      toast({ type: "success", title: "Product type added" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.productTypes() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Create failed", description: getErrorMessage(err) }),
  });

  const deleteType = useMutation({
    mutationFn: medusaParityApi.deleteProductType,
    onSuccess: () => {
      toast({ type: "success", title: "Product type removed" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.productTypes() });
    },
  });

  const createTag = useMutation({
    mutationFn: medusaParityApi.createProductTag,
    onSuccess: () => {
      toast({ type: "success", title: "Tag added" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.productTags() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Create failed", description: getErrorMessage(err) }),
  });

  const deleteTag = useMutation({
    mutationFn: medusaParityApi.deleteProductTag,
    onSuccess: () => {
      toast({ type: "success", title: "Tag removed" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.productTags() });
    },
  });

  return { createType, deleteType, createTag, deleteTag };
}

export function useCampaigns() {
  return useQuery({
    queryKey: queryKeys.settings.campaigns(),
    queryFn: medusaParityApi.listCampaigns,
  });
}

export function useCampaignMutations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createMutation = useMutation({
    mutationFn: (payload: CreateCampaignInput) => medusaParityApi.createCampaign(payload),
    onSuccess: () => {
      toast({ type: "success", title: "Campaign created" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.campaigns() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Create failed", description: getErrorMessage(err) }),
  });

  const deleteMutation = useMutation({
    mutationFn: medusaParityApi.deleteCampaign,
    onSuccess: () => {
      toast({ type: "success", title: "Campaign deleted" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.campaigns() });
    },
  });

  return { createMutation, deleteMutation };
}

export function useDraftOrders() {
  return useQuery({
    queryKey: queryKeys.settings.draftOrders(),
    queryFn: medusaParityApi.listDraftOrders,
  });
}

export function useDraftOrderMutations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.settings.draftOrders() });
    void queryClient.invalidateQueries({ queryKey: queryKeys.orders.all() });
  };

  const createMutation = useMutation({
    mutationFn: (payload: CreateDraftOrderInput) =>
      medusaParityApi.createDraftOrder(payload),
    onSuccess: () => {
      invalidate();
      toast({ type: "success", title: "Draft order created" });
    },
    onError: (err) =>
      toast({ type: "error", title: "Create failed", description: getErrorMessage(err) }),
  });

  const convertMutation = useMutation({
    mutationFn: medusaParityApi.convertDraftOrder,
    onSuccess: () => {
      invalidate();
      toast({ type: "success", title: "Converted to live order" });
    },
    onError: (err) =>
      toast({
        type: "error",
        title: "Conversion failed",
        description: getErrorMessage(err),
      }),
  });

  const cancelMutation = useMutation({
    mutationFn: medusaParityApi.cancelDraftOrder,
    onSuccess: () => {
      invalidate();
      toast({ type: "info", title: "Draft canceled" });
    },
  });

  return { createMutation, convertMutation, cancelMutation };
}

export function useReturnAndRefundReasons() {
  const returnQuery = useQuery({
    queryKey: queryKeys.settings.returnReasons(),
    queryFn: medusaParityApi.listReturnReasons,
  });
  const refundQuery = useQuery({
    queryKey: queryKeys.settings.refundReasons(),
    queryFn: medusaParityApi.listRefundReasons,
  });
  return { returnQuery, refundQuery };
}

export function useReasonMutations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createReturnReason = useMutation({
    mutationFn: (payload: CreateReturnReasonInput) =>
      medusaParityApi.createReturnReason(payload),
    onSuccess: () => {
      toast({ type: "success", title: "Return reason added" });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.settings.returnReasons(),
      });
    },
    onError: (err) =>
      toast({ type: "error", title: "Create failed", description: getErrorMessage(err) }),
  });

  const deleteReturnReason = useMutation({
    mutationFn: medusaParityApi.deleteReturnReason,
    onSuccess: () => {
      toast({ type: "success", title: "Return reason removed" });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.settings.returnReasons(),
      });
    },
  });

  const createRefundReason = useMutation({
    mutationFn: (payload: CreateRefundReasonInput) =>
      medusaParityApi.createRefundReason(payload),
    onSuccess: () => {
      toast({ type: "success", title: "Refund reason added" });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.settings.refundReasons(),
      });
    },
    onError: (err) =>
      toast({ type: "error", title: "Create failed", description: getErrorMessage(err) }),
  });

  const deleteRefundReason = useMutation({
    mutationFn: medusaParityApi.deleteRefundReason,
    onSuccess: () => {
      toast({ type: "success", title: "Refund reason removed" });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.settings.refundReasons(),
      });
    },
  });

  return {
    createReturnReason,
    deleteReturnReason,
    createRefundReason,
    deleteRefundReason,
  };
}
