import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@zay/ui";
import { queryKeys } from "@/shared/api/query-keys";
import { getErrorMessage } from "@/shared/lib/format";
import { customersApi } from "../api/customers.api";

export function useCustomersList(
  params: { q?: string; limit?: number; offset?: number },
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.customers.list(params as Record<string, unknown>),
    queryFn: () => customersApi.list(params),
    enabled,
  });
}

export function useCustomerDetail(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.customers.detail(id ?? ""),
    queryFn: () => customersApi.retrieve(id!),
    enabled: Boolean(id),
  });
}

export function useCreateCustomer() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: customersApi.create,
    onSuccess: () => {
      toast({ type: "success", title: "Customer created" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.customers.all() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Create failed", description: getErrorMessage(err) }),
  });
}

export function useCustomerDetailActions(id: string) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const updateMutation = useMutation({
    mutationFn: (payload: Parameters<typeof customersApi.update>[1]) =>
      customersApi.update(id, payload),
    onSuccess: () => {
      toast({ type: "success", title: "Customer saved" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.customers.all() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Save failed", description: getErrorMessage(err) }),
  });

  const addAddressMutation = useMutation({
    mutationFn: (payload: Parameters<typeof customersApi.addAddress>[1]) =>
      customersApi.addAddress(id, payload),
    onSuccess: () => {
      toast({ type: "success", title: "Address added" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.customers.detail(id) });
    },
    onError: (err) =>
      toast({
        type: "error",
        title: "Add address failed",
        description: getErrorMessage(err),
      }),
  });

  const deleteMutation = useMutation({
    mutationFn: () => customersApi.delete(id),
    onSuccess: () => {
      toast({ type: "success", title: "Customer deleted" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.customers.all() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Delete failed", description: getErrorMessage(err) }),
  });

  return { updateMutation, addAddressMutation, deleteMutation };
}

export function useCustomerGroups() {
  return useQuery({
    queryKey: queryKeys.customers.groups(),
    queryFn: customersApi.listGroups,
  });
}

export function useCustomerGroupMutations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createGroupMutation = useMutation({
    mutationFn: customersApi.createGroup,
    onSuccess: () => {
      toast({ type: "success", title: "Group created" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.customers.groups() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Create failed", description: getErrorMessage(err) }),
  });

  const assignMutation = useMutation({
    mutationFn: (vars: { groupId: string; customerId: string }) =>
      customersApi.assignToGroup(vars.groupId, [vars.customerId]),
    onSuccess: () => {
      toast({ type: "success", title: "Customer added to group" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.customers.all() });
    },
    onError: (err) =>
      toast({
        type: "error",
        title: "Assign failed",
        description: getErrorMessage(err),
      }),
  });

  return { createGroupMutation, assignMutation };
}
