import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  CreateFulfillmentSetInput,
  CreateInviteInput,
  CreateServiceZoneInput,
  CreateShippingOptionInput,
  CreateShippingProfileInput,
  CreateTaxRateInput,
  CreateTaxRegionInput,
  UpdateTaxRegionInput,
} from "@zay/types";
import { useToast } from "@zay/ui";
import { queryKeys } from "@/shared/api/query-keys";
import { getErrorMessage } from "@/shared/lib/format";
import { operationsApi } from "../api/operations.api";

export function useStaffUsers() {
  return useQuery({
    queryKey: queryKeys.settings.users(),
    queryFn: operationsApi.listUsers,
  });
}

export function useStaffInvites() {
  return useQuery({
    queryKey: queryKeys.settings.invites(),
    queryFn: operationsApi.listInvites,
  });
}

export function useTeamMutations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const updateRolesMutation = useMutation({
    mutationFn: (vars: { id: string; roleIds: string[] }) =>
      operationsApi.updateUserRoles(vars.id, vars.roleIds),
    onSuccess: () => {
      toast({ type: "success", title: "Roles updated" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.users() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Update failed", description: getErrorMessage(err) }),
  });

  const deleteUserMutation = useMutation({
    mutationFn: operationsApi.deleteUser,
    onSuccess: () => {
      toast({ type: "success", title: "User removed" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.users() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Remove failed", description: getErrorMessage(err) }),
  });

  const createInviteMutation = useMutation({
    mutationFn: (payload: CreateInviteInput) => operationsApi.createInvite(payload),
    onSuccess: () => {
      toast({ type: "success", title: "Invite created" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.invites() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Invite failed", description: getErrorMessage(err) }),
  });

  const deleteInviteMutation = useMutation({
    mutationFn: operationsApi.deleteInvite,
    onSuccess: () => {
      toast({ type: "info", title: "Invite revoked" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.invites() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Revoke failed", description: getErrorMessage(err) }),
  });

  return {
    updateRolesMutation,
    deleteUserMutation,
    createInviteMutation,
    deleteInviteMutation,
  };
}

export function useTaxRegions() {
  return useQuery({
    queryKey: queryKeys.settings.taxRegions(),
    queryFn: operationsApi.listTaxRegions,
  });
}

export function useTaxMutations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.settings.taxRegions() });
  };

  const createRegionMutation = useMutation({
    mutationFn: (payload: CreateTaxRegionInput) => operationsApi.createTaxRegion(payload),
    onSuccess: () => {
      invalidate();
      toast({ type: "success", title: "Tax region created" });
    },
    onError: (err) =>
      toast({ type: "error", title: "Create failed", description: getErrorMessage(err) }),
  });

  const updateRegionMutation = useMutation({
    mutationFn: (vars: { id: string; payload: UpdateTaxRegionInput }) =>
      operationsApi.updateTaxRegion(vars.id, vars.payload),
    onSuccess: () => {
      invalidate();
      toast({ type: "success", title: "Tax region updated" });
    },
    onError: (err) =>
      toast({ type: "error", title: "Update failed", description: getErrorMessage(err) }),
  });

  const deleteRegionMutation = useMutation({
    mutationFn: operationsApi.deleteTaxRegion,
    onSuccess: () => {
      invalidate();
      toast({ type: "success", title: "Tax region deleted" });
    },
    onError: (err) =>
      toast({ type: "error", title: "Delete failed", description: getErrorMessage(err) }),
  });

  const createRateMutation = useMutation({
    mutationFn: (vars: { regionId: string; payload: CreateTaxRateInput }) =>
      operationsApi.createTaxRate(vars.regionId, vars.payload),
    onSuccess: () => {
      invalidate();
      toast({ type: "success", title: "Tax rate added" });
    },
    onError: (err) =>
      toast({ type: "error", title: "Add rate failed", description: getErrorMessage(err) }),
  });

  const deleteRateMutation = useMutation({
    mutationFn: (vars: { regionId: string; rateId: string }) =>
      operationsApi.deleteTaxRate(vars.regionId, vars.rateId),
    onSuccess: () => {
      invalidate();
      toast({ type: "success", title: "Tax rate removed" });
    },
    onError: (err) =>
      toast({ type: "error", title: "Delete failed", description: getErrorMessage(err) }),
  });

  return {
    createRegionMutation,
    updateRegionMutation,
    deleteRegionMutation,
    createRateMutation,
    deleteRateMutation,
  };
}

export function useShippingProfiles() {
  return useQuery({
    queryKey: queryKeys.settings.shippingProfiles(),
    queryFn: operationsApi.listShippingProfiles,
  });
}

export function useFulfillmentSets() {
  return useQuery({
    queryKey: queryKeys.settings.fulfillmentSets(),
    queryFn: operationsApi.listFulfillmentSets,
  });
}

export function useShippingMutations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const invalidateAll = () => {
    void queryClient.invalidateQueries({
      queryKey: queryKeys.settings.shippingProfiles(),
    });
    void queryClient.invalidateQueries({
      queryKey: queryKeys.settings.fulfillmentSets(),
    });
  };

  const createProfileMutation = useMutation({
    mutationFn: (payload: CreateShippingProfileInput) =>
      operationsApi.createShippingProfile(payload),
    onSuccess: () => {
      invalidateAll();
      toast({ type: "success", title: "Profile created" });
    },
    onError: (err) =>
      toast({ type: "error", title: "Create failed", description: getErrorMessage(err) }),
  });

  const deleteProfileMutation = useMutation({
    mutationFn: operationsApi.deleteShippingProfile,
    onSuccess: () => {
      invalidateAll();
      toast({ type: "success", title: "Profile deleted" });
    },
    onError: (err) =>
      toast({ type: "error", title: "Delete failed", description: getErrorMessage(err) }),
  });

  const createSetMutation = useMutation({
    mutationFn: (
      payload: CreateFulfillmentSetInput & { stockLocationId?: string },
    ) => operationsApi.createFulfillmentSet(payload),
    onSuccess: () => {
      invalidateAll();
      toast({ type: "success", title: "Fulfillment set created" });
    },
    onError: (err) =>
      toast({ type: "error", title: "Create failed", description: getErrorMessage(err) }),
  });

  const deleteSetMutation = useMutation({
    mutationFn: operationsApi.deleteFulfillmentSet,
    onSuccess: () => {
      invalidateAll();
      toast({ type: "success", title: "Fulfillment set deleted" });
    },
    onError: (err) =>
      toast({ type: "error", title: "Delete failed", description: getErrorMessage(err) }),
  });

  const createZoneMutation = useMutation({
    mutationFn: (vars: {
      fulfillmentSetId: string;
      payload: CreateServiceZoneInput;
    }) => operationsApi.createServiceZone(vars.fulfillmentSetId, vars.payload),
    onSuccess: () => {
      invalidateAll();
      toast({ type: "success", title: "Service zone added" });
    },
    onError: (err) =>
      toast({ type: "error", title: "Add zone failed", description: getErrorMessage(err) }),
  });

  const deleteZoneMutation = useMutation({
    mutationFn: (vars: { fulfillmentSetId: string; zoneId: string }) =>
      operationsApi.deleteServiceZone(vars.fulfillmentSetId, vars.zoneId),
    onSuccess: () => {
      invalidateAll();
      toast({ type: "success", title: "Service zone removed" });
    },
    onError: (err) =>
      toast({ type: "error", title: "Delete failed", description: getErrorMessage(err) }),
  });

  const createOptionMutation = useMutation({
    mutationFn: (payload: CreateShippingOptionInput) =>
      operationsApi.createShippingOption(payload),
    onSuccess: () => {
      invalidateAll();
      toast({ type: "success", title: "Shipping option created" });
    },
    onError: (err) =>
      toast({
        type: "error",
        title: "Create option failed",
        description: getErrorMessage(err),
      }),
  });

  const deleteOptionMutation = useMutation({
    mutationFn: operationsApi.deleteShippingOption,
    onSuccess: () => {
      invalidateAll();
      toast({ type: "success", title: "Shipping option deleted" });
    },
    onError: (err) =>
      toast({ type: "error", title: "Delete failed", description: getErrorMessage(err) }),
  });

  return {
    createProfileMutation,
    deleteProfileMutation,
    createSetMutation,
    deleteSetMutation,
    createZoneMutation,
    deleteZoneMutation,
    createOptionMutation,
    deleteOptionMutation,
  };
}
