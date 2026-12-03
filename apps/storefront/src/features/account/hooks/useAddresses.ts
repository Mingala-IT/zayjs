"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { CustomerAddressDTO, CustomerDTO } from "@zay/types";
import { useToast } from "@zay/ui";
import { getStoreErrorMessage } from "@/shared/lib/format";
import { accountApi } from "../api/account.api";
import { addressSchema, type AddressFormValues } from "../schemas/account.schema";

export function useSaveAddress(options: {
  editingAddress: CustomerAddressDTO | null;
  onSaved?: () => void;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { editingAddress, onSaved } = options;

  return useMutation({
    mutationFn: async (vals: AddressFormValues) => {
      const payload = {
        addressName: vals.addressName || null,
        firstName: vals.firstName || null,
        lastName: vals.lastName || null,
        address1: vals.address1,
        address2: vals.address2 || null,
        city: vals.city,
        province: vals.province || null,
        postalCode: vals.postalCode || null,
        countryCode: vals.countryCode.toLowerCase(),
        phone: vals.phone || null,
        isDefaultShipping: Boolean(vals.isDefaultShipping),
      };
      if (editingAddress) {
        return accountApi.updateAddress(editingAddress.id, payload);
      }
      return accountApi.addAddress(payload);
    },
    onSuccess: () => {
      onSaved?.();
      toast({
        type: "success",
        title: editingAddress ? "Address updated" : "Address saved",
      });
      void queryClient.invalidateQueries({ queryKey: ["storefront", "customer"] });
    },
    onError: (err) =>
      toast({
        type: "error",
        title: "Could not save address",
        description: getStoreErrorMessage(err),
      }),
  });
}

export function useDeleteAddress() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (addressId: string) => accountApi.deleteAddress(addressId),
    onSuccess: () => {
      toast({ type: "info", title: "Address removed" });
      void queryClient.invalidateQueries({ queryKey: ["storefront", "customer"] });
    },
    onError: (err) =>
      toast({
        type: "error",
        title: "Delete failed",
        description: getStoreErrorMessage(err),
      }),
  });
}

/** Add/edit address modal: form state, open/close handlers, and save mutation. */
export function useAddressEditor(customer: CustomerDTO | null) {
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<CustomerAddressDTO | null>(null);

  const addressForm = useForm<AddressFormValues>({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      addressName: "",
      firstName: "",
      lastName: "",
      address1: "",
      address2: "",
      city: "",
      province: "",
      postalCode: "",
      countryCode: "mm",
      phone: "",
      isDefaultShipping: false,
    },
  });

  const saveAddressMutation = useSaveAddress({
    editingAddress,
    onSaved: () => {
      setAddressModalOpen(false);
      setEditingAddress(null);
    },
  });

  function openNewAddressModal() {
    setEditingAddress(null);
    addressForm.reset({
      addressName: "",
      firstName: customer?.firstName ?? "",
      lastName: customer?.lastName ?? "",
      address1: "",
      address2: "",
      city: "",
      province: "",
      postalCode: "",
      countryCode: "mm",
      phone: customer?.phone ?? "",
      isDefaultShipping: (customer?.addresses.length ?? 0) === 0,
    });
    setAddressModalOpen(true);
  }

  function openEditAddressModal(addr: CustomerAddressDTO) {
    setEditingAddress(addr);
    addressForm.reset({
      addressName: addr.addressName ?? "",
      firstName: addr.firstName ?? "",
      lastName: addr.lastName ?? "",
      address1: addr.address1,
      address2: addr.address2 ?? "",
      city: addr.city,
      province: addr.province ?? "",
      postalCode: addr.postalCode ?? "",
      countryCode: addr.countryCode,
      phone: addr.phone ?? "",
      isDefaultShipping: addr.isDefaultShipping,
    });
    setAddressModalOpen(true);
  }

  return {
    addressForm,
    addressModalOpen,
    setAddressModalOpen,
    editingAddress,
    saveAddressMutation,
    openNewAddressModal,
    openEditAddressModal,
  };
}
