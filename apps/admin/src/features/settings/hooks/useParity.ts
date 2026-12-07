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
      toast.success("Product type added successfully.");
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.productTypes() });
    },
    onError: (err) =>
      toast.error("Unable to add product type.", { description: getErrorMessage(err) }),
  });

  const deleteType = useMutation({
    mutationFn: catalogExtApi.deleteProductType,
    onSuccess: () => {
      toast.success("Product type removed successfully.");
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.productTypes() });
    },
    onError: (err) =>
      toast.error("Unable to remove product type.", { description: getErrorMessage(err) }),
  });

  const createTag = useMutation({
    mutationFn: catalogExtApi.createProductTag,
    onSuccess: () => {
      toast.success("Product tag added successfully.");
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.productTags() });
    },
    onError: (err) =>
      toast.error("Unable to add product tag.", { description: getErrorMessage(err) }),
  });

  const deleteTag = useMutation({
    mutationFn: catalogExtApi.deleteProductTag,
    onSuccess: () => {
      toast.success("Product tag removed successfully.");
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.productTags() });
    },
    onError: (err) =>
      toast.error("Unable to remove product tag.", { description: getErrorMessage(err) }),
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
      toast.success("Campaign created successfully.");
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.campaigns() });
    },
    onError: (err) =>
      toast.error("Unable to create campaign.", { description: getErrorMessage(err) }),
  });

  const deleteMutation = useMutation({
    mutationFn: catalogExtApi.deleteCampaign,
    onSuccess: () => {
      toast.success("Campaign deleted successfully.");
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.campaigns() });
    },
    onError: (err) =>
      toast.error("Unable to delete campaign.", { description: getErrorMessage(err) }),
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
      toast.success("Draft order created successfully.");
    },
    onError: (err) =>
      toast.error("Unable to create draft order.", { description: getErrorMessage(err) }),
  });

  const convertMutation = useMutation({
    mutationFn: catalogExtApi.convertDraftOrder,
    onSuccess: () => {
      invalidate();
      toast.success("Draft order converted successfully.");
    },
    onError: (err) =>
      toast.error("Unable to convert draft order.", { description: getErrorMessage(err) }),
  });

  const cancelMutation = useMutation({
    mutationFn: catalogExtApi.cancelDraftOrder,
    onSuccess: () => {
      invalidate();
      toast.info("Draft order canceled.");
    },
    onError: (err) =>
      toast.error("Unable to cancel draft order.", { description: getErrorMessage(err) }),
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
      toast.success("Return reason added successfully.");
      void queryClient.invalidateQueries({
        queryKey: queryKeys.settings.returnReasons(),
      });
    },
    onError: (err) =>
      toast.error("Unable to add return reason.", { description: getErrorMessage(err) }),
  });

  const deleteReturnReason = useMutation({
    mutationFn: catalogExtApi.deleteReturnReason,
    onSuccess: () => {
      toast.success("Return reason removed successfully.");
      void queryClient.invalidateQueries({
        queryKey: queryKeys.settings.returnReasons(),
      });
    },
    onError: (err) =>
      toast.error("Unable to remove return reason.", { description: getErrorMessage(err) }),
  });

  const createRefundReason = useMutation({
    mutationFn: (payload: CreateRefundReasonInput) =>
      catalogExtApi.createRefundReason(payload),
    onSuccess: () => {
      toast.success("Refund reason added successfully.");
      void queryClient.invalidateQueries({
        queryKey: queryKeys.settings.refundReasons(),
      });
    },
    onError: (err) =>
      toast.error("Unable to add refund reason.", { description: getErrorMessage(err) }),
  });

  const deleteRefundReason = useMutation({
    mutationFn: catalogExtApi.deleteRefundReason,
    onSuccess: () => {
      toast.success("Refund reason removed successfully.");
      void queryClient.invalidateQueries({
        queryKey: queryKeys.settings.refundReasons(),
      });
    },
    onError: (err) =>
      toast.error("Unable to remove refund reason.", { description: getErrorMessage(err) }),
  });

  return {
    createReturnReason,
    deleteReturnReason,
    createRefundReason,
    deleteRefundReason,
  };
}
