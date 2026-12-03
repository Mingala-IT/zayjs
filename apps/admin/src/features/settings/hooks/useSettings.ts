import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { OutboxStatus } from "@zay/types";
import { useToast } from "@zay/ui";
import { queryKeys } from "@/shared/api/query-keys";
import { getErrorMessage } from "@/shared/lib/format";
import { settingsApi } from "../api/settings.api";

export function useStoreSettings() {
  return useQuery({
    queryKey: queryKeys.settings.store(),
    queryFn: settingsApi.getStore,
  });
}

export function useUpdateStoreSettings() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: settingsApi.updateStore,
    onSuccess: () => {
      toast({ type: "success", title: "Store saved" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.store() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Save failed", description: getErrorMessage(err) }),
  });
}

export function useRegionsList() {
  return useQuery({
    queryKey: queryKeys.settings.regions(),
    queryFn: settingsApi.listRegions,
  });
}

export function useRegionMutations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const saveMutation = useMutation({
    mutationFn: (vars: {
      id?: string;
      payload: Parameters<typeof settingsApi.createRegion>[0];
    }) =>
      vars.id
        ? settingsApi.updateRegion(vars.id, vars.payload)
        : settingsApi.createRegion(vars.payload),
    onSuccess: (_, vars) => {
      toast({ type: "success", title: vars.id ? "Region saved" : "Region created" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.regions() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Save failed", description: getErrorMessage(err) }),
  });

  const deleteMutation = useMutation({
    mutationFn: settingsApi.deleteRegion,
    onSuccess: () => {
      toast({ type: "success", title: "Region deleted" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.regions() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Delete failed", description: getErrorMessage(err) }),
  });

  return { saveMutation, deleteMutation };
}

export function useSalesChannelsList(enabled = true) {
  return useQuery({
    queryKey: queryKeys.settings.salesChannels(),
    queryFn: settingsApi.listSalesChannels,
    enabled,
  });
}

export function useSalesChannelMutations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createMutation = useMutation({
    mutationFn: settingsApi.createSalesChannel,
    onSuccess: () => {
      toast({ type: "success", title: "Channel created" });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.settings.salesChannels(),
      });
    },
    onError: (err) =>
      toast({ type: "error", title: "Create failed", description: getErrorMessage(err) }),
  });

  const linkProductMutation = useMutation({
    mutationFn: (vars: { channelId: string; productId: string }) =>
      settingsApi.linkProductToChannel(vars.channelId, vars.productId),
    onSuccess: () => {
      toast({ type: "success", title: "Product linked" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.products.all() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Link failed", description: getErrorMessage(err) }),
  });

  const deleteMutation = useMutation({
    mutationFn: settingsApi.deleteSalesChannel,
    onSuccess: () => {
      toast({ type: "success", title: "Channel deleted" });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.settings.salesChannels(),
      });
    },
    onError: (err) =>
      toast({ type: "error", title: "Delete failed", description: getErrorMessage(err) }),
  });

  return { createMutation, linkProductMutation, deleteMutation };
}

export function useStockLocationsList() {
  return useQuery({
    queryKey: queryKeys.settings.stockLocations(),
    queryFn: settingsApi.listLocations,
  });
}

export function useStockLocationMutations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createMutation = useMutation({
    mutationFn: settingsApi.createLocation,
    onSuccess: () => {
      toast({ type: "success", title: "Location created" });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.settings.stockLocations(),
      });
    },
    onError: (err) =>
      toast({ type: "error", title: "Create failed", description: getErrorMessage(err) }),
  });

  const linkChannelMutation = useMutation({
    mutationFn: (vars: { locationId: string; channelId: string }) =>
      settingsApi.linkChannelToLocation(vars.locationId, vars.channelId),
    onSuccess: () => {
      toast({ type: "success", title: "Channel linked" });
    },
    onError: (err) =>
      toast({ type: "error", title: "Link failed", description: getErrorMessage(err) }),
  });

  const deleteMutation = useMutation({
    mutationFn: settingsApi.deleteLocation,
    onSuccess: () => {
      toast({ type: "success", title: "Location deleted" });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.settings.stockLocations(),
      });
    },
    onError: (err) =>
      toast({ type: "error", title: "Delete failed", description: getErrorMessage(err) }),
  });

  return { createMutation, linkChannelMutation, deleteMutation };
}

export function useRbacRoles() {
  return useQuery({
    queryKey: queryKeys.settings.roles(),
    queryFn: settingsApi.listRoles,
  });
}

export function useRbacPermissions(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.settings.permissions(),
    queryFn: settingsApi.listPermissions,
    enabled,
  });
}

export function useRbacRoleMutations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const saveMutation = useMutation({
    mutationFn: (vars: {
      id?: string;
      name: string;
      description: string;
      permissions: string[];
    }) => {
      const { id, ...payload } = vars;
      return id ? settingsApi.updateRole(id, payload) : settingsApi.createRole(payload);
    },
    onSuccess: (_, vars) => {
      toast({ type: "success", title: vars.id ? "Role saved" : "Role created" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.roles() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Save failed", description: getErrorMessage(err) }),
  });

  const deleteMutation = useMutation({
    mutationFn: settingsApi.deleteRole,
    onSuccess: () => {
      toast({ type: "success", title: "Role deleted" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.roles() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Delete failed", description: getErrorMessage(err) }),
  });

  return { saveMutation, deleteMutation };
}

export function useApiKeysList() {
  return useQuery({
    queryKey: queryKeys.settings.apiKeys(),
    queryFn: settingsApi.listApiKeys,
  });
}

export function useApiKeyMutations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createMutation = useMutation({
    mutationFn: settingsApi.createApiKey,
    onSuccess: () => {
      toast({ type: "success", title: "API key created" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.apiKeys() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Create failed", description: getErrorMessage(err) }),
  });

  const revokeMutation = useMutation({
    mutationFn: settingsApi.revokeApiKey,
    onSuccess: () => {
      toast({ type: "success", title: "API key revoked" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.apiKeys() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Revoke failed", description: getErrorMessage(err) }),
  });

  const syncChannelsMutation = useMutation({
    mutationFn: (vars: { id: string; add: string[]; remove: string[] }) =>
      settingsApi.syncApiKeyChannels(vars.id, { add: vars.add, remove: vars.remove }),
    onSuccess: () => {
      toast({ type: "success", title: "Key channels updated" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.apiKeys() });
    },
    onError: (err) =>
      toast({
        type: "error",
        title: "Channel update failed",
        description: getErrorMessage(err),
      }),
  });

  return { createMutation, revokeMutation, syncChannelsMutation };
}

export function useWebhooksList() {
  return useQuery({
    queryKey: queryKeys.settings.webhooks(),
    queryFn: settingsApi.listWebhooks,
  });
}

export function useWebhookMutations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createMutation = useMutation({
    mutationFn: settingsApi.createWebhook,
    onSuccess: () => {
      toast({ type: "success", title: "Webhook created" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.webhooks() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Create failed", description: getErrorMessage(err) }),
  });

  const toggleMutation = useMutation({
    mutationFn: (vars: { id: string; isActive: boolean }) =>
      settingsApi.updateWebhook(vars.id, { isActive: vars.isActive }),
    onSuccess: (_, vars) => {
      toast({
        type: "success",
        title: vars.isActive ? "Webhook enabled" : "Webhook paused",
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.webhooks() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Update failed", description: getErrorMessage(err) }),
  });

  const deleteMutation = useMutation({
    mutationFn: settingsApi.deleteWebhook,
    onSuccess: () => {
      toast({ type: "success", title: "Webhook deleted" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.webhooks() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Delete failed", description: getErrorMessage(err) }),
  });

  return { createMutation, toggleMutation, deleteMutation };
}

export function useOutboxEvents(
  params: { limit?: number; offset?: number; status?: OutboxStatus } = {},
) {
  return useQuery({
    queryKey: [...queryKeys.settings.outbox(), params],
    queryFn: () => settingsApi.listOutbox(params),
  });
}

export function useFlushOutbox() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: settingsApi.flushOutbox,
    onSuccess: (res) => {
      toast({
        type: "success",
        title: `Delivered ${res.delivered}, failed ${res.failed}`,
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.outbox() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Flush failed", description: getErrorMessage(err) }),
  });
}

export function useWorkflowExecutions(limit = 50) {
  return useQuery({
    queryKey: queryKeys.settings.workflows(),
    queryFn: () => settingsApi.listWorkflowExecutions(limit),
  });
}

export function useKernelMeta() {
  return useQuery({
    queryKey: queryKeys.kernel.meta(),
    queryFn: settingsApi.getKernelMeta,
  });
}
