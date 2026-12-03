"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import type { CustomerDTO } from "@zay/types";
import { useToast } from "@zay/ui";
import { getStoreErrorMessage } from "@/shared/lib/format";
import { accountApi } from "../api/account.api";
import { profileSchema, type ProfileFormValues } from "../schemas/account.schema";

/** Profile form state, hydrated from the loaded customer record. */
export function useProfileForm(customer: CustomerDTO | null) {
  const profileForm = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { firstName: "", lastName: "", phone: "", companyName: "" },
  });

  useEffect(() => {
    if (!customer) return;
    profileForm.reset({
      firstName: customer.firstName ?? "",
      lastName: customer.lastName ?? "",
      phone: customer.phone ?? "",
      companyName: customer.companyName ?? "",
    });
  }, [customer, profileForm]);

  return profileForm;
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (vals: ProfileFormValues) =>
      accountApi.updateCustomerProfile({
        firstName: vals.firstName || null,
        lastName: vals.lastName || null,
        phone: vals.phone || null,
        companyName: vals.companyName || null,
      }),
    onSuccess: () => {
      toast({ type: "success", title: "Profile updated" });
      void queryClient.invalidateQueries({ queryKey: ["storefront", "customer"] });
    },
    onError: (err) =>
      toast({
        type: "error",
        title: "Update failed",
        description: getStoreErrorMessage(err),
      }),
  });
}
