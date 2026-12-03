import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import type { ProductDTO, ProductStatus, ProductVariantDTO } from "@zay/types";
import { Button, Drawer, Field, Input, Select, Textarea } from "@zay/ui";
import { extractVariantPrices } from "../api/products.api";
import {
  addVariantFormSchema,
  editProductFormSchema,
  variantPricesFormSchema,
  type AddVariantFormValues,
  type EditProductFormValues,
  type VariantPricesFormValues,
} from "../schemas/product.schema";

const PRODUCT_STATUS_OPTIONS = [
  { value: "published", label: "Published" },
  { value: "draft", label: "Draft" },
  { value: "proposed", label: "Proposed" },
  { value: "rejected", label: "Rejected" },
];

export function EditProductDrawer({
  open,
  onClose,
  product,
  isPending,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  product: ProductDTO;
  isPending: boolean;
  onSave: (payload: {
    title: string;
    subtitle: string | null;
    description: string | null;
    status: ProductStatus;
  }) => Promise<void>;
}) {
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EditProductFormValues>({
    resolver: zodResolver(editProductFormSchema),
    defaultValues: {
      title: product.title,
      subtitle: product.subtitle ?? "",
      description: product.description ?? "",
      status: product.status,
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        title: product.title,
        subtitle: product.subtitle ?? "",
        description: product.description ?? "",
        status: product.status,
      });
    }
  }, [open, product, reset]);

  async function onSubmit(values: EditProductFormValues) {
    await onSave({
      title: values.title,
      subtitle: values.subtitle || null,
      description: values.description || null,
      status: values.status,
    });
    onClose();
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Edit Product"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="edit-product-form" disabled={isPending}>
            {isPending ? "Saving..." : "Save Changes"}
          </Button>
        </>
      }
    >
      <form
        id="edit-product-form"
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-4"
        noValidate
      >
        <Field label="Title" required error={errors.title?.message}>
          <Input {...register("title")} />
        </Field>
        <Field label="Subtitle">
          <Input {...register("subtitle")} />
        </Field>
        <Field label="Status">
          <Controller
            control={control}
            name="status"
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={(v) => field.onChange(v)}
                options={PRODUCT_STATUS_OPTIONS}
              />
            )}
          />
        </Field>
        <Field label="Description">
          <Textarea rows={4} {...register("description")} />
        </Field>
      </form>
    </Drawer>
  );
}

export function AddVariantDrawer({
  open,
  onClose,
  isPending,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  isPending: boolean;
  onCreate: (payload: {
    title: string;
    sku: string | null;
    prices: Array<{ currencyCode: string; amount: number }>;
  }) => Promise<void>;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AddVariantFormValues>({
    resolver: zodResolver(addVariantFormSchema),
    defaultValues: { title: "", sku: "", usdCents: 2900, mmkAmount: 45000 },
  });

  useEffect(() => {
    if (open) reset({ title: "", sku: "", usdCents: 2900, mmkAmount: 45000 });
  }, [open, reset]);

  async function onSubmit(values: AddVariantFormValues) {
    await onCreate({
      title: values.title,
      sku: values.sku || null,
      prices: [
        { currencyCode: "usd", amount: values.usdCents },
        { currencyCode: "mmk", amount: values.mmkAmount },
      ],
    });
    onClose();
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Add Variant"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="add-variant-form" disabled={isPending}>
            {isPending ? "Creating..." : "Create Variant"}
          </Button>
        </>
      }
    >
      <form
        id="add-variant-form"
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-4"
        noValidate
      >
        <Field label="Variant Title" required error={errors.title?.message}>
          <Input {...register("title")} placeholder="e.g. Navy / XL" />
        </Field>
        <Field label="SKU">
          <Input {...register("sku")} />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="USD (cents)" error={errors.usdCents?.message}>
            <Input type="number" min={0} {...register("usdCents")} />
          </Field>
          <Field label="MMK" error={errors.mmkAmount?.message}>
            <Input type="number" min={0} {...register("mmkAmount")} />
          </Field>
        </div>
      </form>
    </Drawer>
  );
}

export function VariantPricesDrawer({
  variant,
  onClose,
  isPending,
  onSavePrices,
}: {
  variant: ProductVariantDTO | null;
  onClose: () => void;
  isPending: boolean;
  onSavePrices: (
    variantId: string,
    prices: Array<{ currencyCode: string; amount: number }>,
  ) => Promise<void>;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<VariantPricesFormValues>({
    resolver: zodResolver(variantPricesFormSchema),
    defaultValues: { usdCents: 0, mmkAmount: 0 },
  });

  useEffect(() => {
    if (!variant) return;
    const raw = extractVariantPrices(variant);
    const usd = raw.find((p) => p.currencyCode === "usd" && !p.priceListId)?.amount ?? 0;
    const mmk = raw.find((p) => p.currencyCode === "mmk" && !p.priceListId)?.amount ?? 0;
    reset({ usdCents: usd, mmkAmount: mmk });
  }, [reset, variant]);

  async function onSubmit(values: VariantPricesFormValues) {
    if (!variant) return;
    await onSavePrices(variant.id, [
      { currencyCode: "usd", amount: values.usdCents },
      { currencyCode: "mmk", amount: values.mmkAmount },
    ]);
    onClose();
  }

  return (
    <Drawer
      open={Boolean(variant)}
      onClose={onClose}
      title={`Edit Prices — ${variant?.title ?? ""}`}
      description="Update prices for this variant."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="variant-prices-form" disabled={isPending}>
            {isPending ? "Saving..." : "Save Prices"}
          </Button>
        </>
      }
    >
      <form
        id="variant-prices-form"
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-4"
        noValidate
      >
        <Field
          label="USD Amount (minor units / cents)"
          hint="2900 = $29.00"
          error={errors.usdCents?.message}
        >
          <Input type="number" min={0} {...register("usdCents")} />
        </Field>
        <Field label="MMK Amount (Kyat)" error={errors.mmkAmount?.message}>
          <Input type="number" min={0} {...register("mmkAmount")} />
        </Field>
      </form>
    </Drawer>
  );
}
