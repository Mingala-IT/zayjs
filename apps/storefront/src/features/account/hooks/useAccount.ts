"use client";

import { useQuery } from "@tanstack/react-query";
import { accountApi } from "../api/account.api";

export function useCustomerSession() {
  return useQuery({
    queryKey: ["storefront", "session"],
    queryFn: accountApi.getSession,
  });
}

export function useCustomerOrders(userId: string | undefined) {
  return useQuery({
    queryKey: ["storefront", "orders", userId],
    queryFn: accountApi.listMyOrders,
    enabled: Boolean(userId),
  });
}

export function useCustomerProfile(userId: string | undefined) {
  return useQuery({
    queryKey: ["storefront", "customer", userId],
    queryFn: accountApi.getCustomerProfile,
    enabled: Boolean(userId),
  });
}
