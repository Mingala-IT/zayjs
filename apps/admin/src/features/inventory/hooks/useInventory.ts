import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@zay/ui";
import { queryKeys } from "@/shared/api/query-keys";
import { getErrorMessage } from "@/shared/lib/format";
import { inventoryApi } from "../api/inventory.api";

export function useInventoryItems() {
  return useQuery({
    queryKey: queryKeys.inventory.items(),
    queryFn: inventoryApi.listItems,
  });
}

export function useInventoryLocations() {
  return useQuery({
    queryKey: queryKeys.settings.stockLocations(),
    queryFn: inventoryApi.listLocations,
  });
}

export function useInventoryMutations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createItemMutation = useMutation({
    mutationFn: inventoryApi.createItem,
    onSuccess: () => {
      toast({ type: "success", title: "Item created" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.inventory.items() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Create failed", description: getErrorMessage(err) }),
  });

  const upsertLevelMutation = useMutation({
    mutationFn: (vars: {
      itemId: string;
      locationId: string;
      stockedQuantity: number;
      incomingQuantity: number;
    }) =>
      inventoryApi.upsertLevel(vars.itemId, {
        locationId: vars.locationId,
        stockedQuantity: vars.stockedQuantity,
        incomingQuantity: vars.incomingQuantity,
      }),
    onSuccess: () => {
      toast({ type: "success", title: "Stock updated" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.inventory.items() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Update failed", description: getErrorMessage(err) }),
  });

  const adjustMutation = useMutation({
    mutationFn: (vars: { itemId: string; locationId: string; delta: number }) =>
      inventoryApi.adjustLevel(vars.itemId, vars.locationId, vars.delta),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.inventory.items() });
    },
    onError: (err) =>
      toast({
        type: "error",
        title: "Adjustment failed",
        description: getErrorMessage(err),
      }),
  });

  const deleteMutation = useMutation({
    mutationFn: inventoryApi.deleteItem,
    onSuccess: () => {
      toast({ type: "success", title: "Item deleted" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.inventory.items() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Delete failed", description: getErrorMessage(err) }),
  });

  return {
    createItemMutation,
    upsertLevelMutation,
    adjustMutation,
    deleteMutation,
  };
}

export function useReservationsList() {
  return useQuery({
    queryKey: queryKeys.inventory.reservations(),
    queryFn: inventoryApi.listReservations,
  });
}

export function useReservationMutations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createMutation = useMutation({
    mutationFn: inventoryApi.createReservation,
    onSuccess: () => {
      toast({ type: "success", title: "Reservation created" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all() });
    },
    onError: (err) =>
      toast({
        type: "error",
        title: "Reservation failed",
        description: getErrorMessage(err),
      }),
  });

  const releaseMutation = useMutation({
    mutationFn: inventoryApi.releaseReservation,
    onSuccess: () => {
      toast({ type: "success", title: "Reservation released" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all() });
    },
    onError: (err) =>
      toast({ type: "error", title: "Release failed", description: getErrorMessage(err) }),
  });

  return { createMutation, releaseMutation };
}
