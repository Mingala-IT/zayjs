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
import { catalogExtApi } from "../api/parity.api";

export function useProductTypesAndTags() {
  const typesQuery = useQuery({
    queryKey: queryKeys.settings.productTypes(),
    queryFn: catalogExtApi.listProductTypes,
  });
  const tagsQuery = useQuery({
    queryKey: queryKeys.settings.productTags(),
    queryFn: catalogExtApi.listProductTags,
  });
  return { typesQuery, tagsQuery };
}

export function useCatalogTaxonomyMutations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createType = useMutation({
    mutationFn: catalogExtApi.createProductType,
    onSuccess: () => {
      toast({ type: "success", title: "Product type added" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.productTypes() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Create failed", description: getErrorMessage(err) }),
  });

  const deleteType = useMutation({
    mutationFn: catalogExtApi.deleteProductType,
    onSuccess: () => {
      toast({ type: "success", title: "Product type removed" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.productTypes() });
    },
  });

  const createTag = useMutation({
    mutationFn: catalogExtApi.createProductTag,
    onSuccess: () => {
      toast({ type: "success", title: "Tag added" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.productTags() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Create failed", description: getErrorMessage(err) }),
  });

  const deleteTag = useMutation({
    mutationFn: catalogExtApi.deleteProductTag,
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
    queryFn: catalogExtApi.listCampaigns,
  });
}

export function useCampaignMutations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createMutation = useMutation({
    mutationFn: (payload: CreateCampaignInput) => catalogExtApi.createCampaign(payload),
    onSuccess: () => {
      toast({ type: "success", title: "Campaign created" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.campaigns() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Create failed", description: getErrorMessage(err) }),
  });

  const deleteMutation = useMutation({
    mutationFn: catalogExtApi.deleteCampaign,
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
    queryFn: catalogExtApi.listDraftOrders,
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
      catalogExtApi.createDraftOrder(payload),
    onSuccess: () => {
      invalidate();
      toast({ type: "success", title: "Draft order created" });
    },
    onError: (err) =>
      toast({ type: "error", title: "Create failed", description: getErrorMessage(err) }),
  });

  const convertMutation = useMutation({
    mutationFn: catalogExtApi.convertDraftOrder,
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
    mutationFn: catalogExtApi.cancelDraftOrder,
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
    queryFn: catalogExtApi.listReturnReasons,
  });
  const refundQuery = useQuery({
    queryKey: queryKeys.settings.refundReasons(),
    queryFn: catalogExtApi.listRefundReasons,
  });
  return { returnQuery, refundQuery };
}

export function useReasonMutations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createReturnReason = useMutation({
    mutationFn: (payload: CreateReturnReasonInput) =>
      catalogExtApi.createReturnReason(payload),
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
    mutationFn: catalogExtApi.deleteReturnReason,
    onSuccess: () => {
      toast({ type: "success", title: "Return reason removed" });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.settings.returnReasons(),
      });
    },
  });

  const createRefundReason = useMutation({
    mutationFn: (payload: CreateRefundReasonInput) =>
      catalogExtApi.createRefundReason(payload),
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
    mutationFn: catalogExtApi.deleteRefundReason,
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
