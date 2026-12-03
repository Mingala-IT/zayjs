import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@zay/ui";
import { queryKeys } from "@/shared/api/query-keys";
import { getErrorMessage } from "@/shared/lib/format";
import { ordersApi, type OrdersListParams } from "../api/orders.api";

export function useOrdersList(params: OrdersListParams, enabled = true) {
  return useQuery({
    queryKey: queryKeys.orders.list(params as Record<string, unknown>),
    queryFn: () => ordersApi.list(params),
    enabled,
  });
}

export function useOrderDetail(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.orders.detail(id ?? ""),
    queryFn: () => ordersApi.retrieve(id!),
    enabled: Boolean(id),
  });
}

export function useOrderEvents(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.orders.events(id ?? ""),
    queryFn: () => ordersApi.listEvents(id!),
    enabled: Boolean(id),
  });
}

export function useOrderStockLocations(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.settings.stockLocations(),
    queryFn: ordersApi.listStockLocations,
    enabled,
  });
}

export function useOrderActions(id: string) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.orders.detail(id) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.orders.events(id) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.orders.all() });
  };

  const captureMutation = useMutation({
    mutationFn: () => ordersApi.capture(id),
    onSuccess: () => {
      invalidate();
      toast({ type: "success", title: "Payment captured" });
    },
    onError: (err) =>
      toast({ type: "error", title: "Capture failed", description: getErrorMessage(err) }),
  });

  const refundMutation = useMutation({
    mutationFn: (payload: { amount: number; reason: string }) =>
      ordersApi.refund(id, payload),
    onSuccess: () => {
      invalidate();
      toast({ type: "success", title: "Refund issued" });
    },
    onError: (err) =>
      toast({ type: "error", title: "Refund failed", description: getErrorMessage(err) }),
  });

  const fulfillMutation = useMutation({
    mutationFn: (payload: {
      locationId: string | null;
      items: Array<{ orderItemId: string; quantity: number }>;
    }) =>
      ordersApi.createFulfillment(id, {
        providerId: "flat-rate",
        locationId: payload.locationId,
        items: payload.items,
      }),
    onSuccess: () => {
      invalidate();
      toast({ type: "success", title: "Shipment created" });
    },
    onError: (err) =>
      toast({
        type: "error",
        title: "Shipment failed",
        description: getErrorMessage(err),
      }),
  });

  const shipFulfillmentMutation = useMutation({
    mutationFn: (vars: { fulfillmentId: string; trackingNumber?: string }) =>
      ordersApi.shipFulfillment(id, vars.fulfillmentId, {
        trackingNumber: vars.trackingNumber || undefined,
      }),
    onSuccess: () => {
      invalidate();
      toast({ type: "success", title: "Shipment marked shipped" });
    },
    onError: (err) =>
      toast({
        type: "error",
        title: "Ship update failed",
        description: getErrorMessage(err),
      }),
  });

  const deliverFulfillmentMutation = useMutation({
    mutationFn: (fulfillmentId: string) => ordersApi.deliverFulfillment(id, fulfillmentId),
    onSuccess: () => {
      invalidate();
      toast({ type: "success", title: "Shipment marked delivered" });
    },
    onError: (err) =>
      toast({
        type: "error",
        title: "Delivery update failed",
        description: getErrorMessage(err),
      }),
  });

  const cancelFulfillmentMutation = useMutation({
    mutationFn: (fulfillmentId: string) => ordersApi.cancelFulfillment(id, fulfillmentId),
    onSuccess: () => {
      invalidate();
      toast({ type: "info", title: "Shipment canceled" });
    },
    onError: (err) =>
      toast({
        type: "error",
        title: "Cancel shipment failed",
        description: getErrorMessage(err),
      }),
  });

  const addNoteMutation = useMutation({
    mutationFn: (message: string) => ordersApi.addNote(id, message),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders.events(id) });
      toast({ type: "success", title: "Note added" });
    },
    onError: (err) =>
      toast({
        type: "error",
        title: "Could not add note",
        description: getErrorMessage(err),
      }),
  });

  const cancelMutation = useMutation({
    mutationFn: () => ordersApi.cancel(id),
    onSuccess: () => {
      invalidate();
      toast({ type: "info", title: "Order canceled" });
    },
    onError: (err) =>
      toast({ type: "error", title: "Cancel failed", description: getErrorMessage(err) }),
  });

  return {
    captureMutation,
    refundMutation,
    fulfillMutation,
    shipFulfillmentMutation,
    deliverFulfillmentMutation,
    cancelFulfillmentMutation,
    addNoteMutation,
    cancelMutation,
  };
}
