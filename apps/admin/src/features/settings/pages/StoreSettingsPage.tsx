import { zodResolver } from "@hookform/resolvers/zod";
import { Store } from "lucide-react";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { PermissionGate, PluginSlot } from "@zay/admin-sdk";
import { DEFAULT_CURRENCY_CODE, DEFAULT_SUPPORTED_CURRENCY_CODES } from "@zay/utils";
import {
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  Select,
  Skeleton,
} from "@zay/ui";
import { QueryErrorCard } from "@/shared/components/QueryState";
import {
  useRegionsList,
  useSalesChannelsList,
  useStockLocationsList,
  useStoreSettings,
  useUpdateStoreSettings,
} from "../hooks/useSettings";
import { storeFormSchema, type StoreFormValues } from "../schemas/settings.schema";

export function StoreSettingsPage() {
  const storeQuery = useStoreSettings();
  const regionsQuery = useRegionsList();
  const channelsQuery = useSalesChannelsList();
  const locationsQuery = useStockLocationsList();
  const saveMutation = useUpdateStoreSettings();

  const form = useForm<StoreFormValues>({
    resolver: zodResolver(storeFormSchema),
    defaultValues: {
      name: "",
      defaultCurrencyCode: DEFAULT_CURRENCY_CODE,
      supportedCurrencies: DEFAULT_SUPPORTED_CURRENCY_CODES.join(", "),
      defaultRegionId: "",
      defaultSalesChannelId: "",
      defaultLocationId: "",
    },
  });

  useEffect(() => {
    const store = storeQuery.data?.store;
    if (!store) return;
    form.reset({
      name: store.name,
      defaultCurrencyCode: store.defaultCurrencyCode,
      supportedCurrencies: store.supportedCurrencyCodes.join(", "),
      defaultRegionId: store.defaultRegionId ?? "",
      defaultSalesChannelId: store.defaultSalesChannelId ?? "",
      defaultLocationId: store.defaultLocationId ?? "",
    });
  }, [form, storeQuery.data]);

  function onSubmit(vals: StoreFormValues) {
    saveMutation.mutate({
      name: vals.name,
      defaultCurrencyCode: vals.defaultCurrencyCode.toLowerCase(),
      supportedCurrencyCodes: vals.supportedCurrencies
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter((s) => s.length === 3),
      defaultRegionId: vals.defaultRegionId || null,
      defaultSalesChannelId: vals.defaultSalesChannelId || null,
      defaultLocationId: vals.defaultLocationId || null,
    });
  }

  const regionOptions = [
    { value: "", label: "None" },
    ...(regionsQuery.data?.regions ?? []).map((r) => ({
      value: r.id,
      label: `${r.name} (${r.currencyCode.toUpperCase()})`,
    })),
  ];

  const channelOptions = [
    { value: "", label: "None" },
    ...(channelsQuery.data?.sales_channels ?? []).map((sc) => ({
      value: sc.id,
      label: sc.name,
    })),
  ];

  const locationOptions = [
    { value: "", label: "None" },
    ...(locationsQuery.data?.stock_locations ?? []).map((loc) => ({
      value: loc.id,
      label: loc.name,
    })),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Store Profile"
        description="Manage store name, currencies, and defaults."
      />
      <PluginSlot name="settings.details.before" />

      {storeQuery.error ? (
        <QueryErrorCard
          error={storeQuery.error}
          onRetry={() => void storeQuery.refetch()}
        />
      ) : (
        <Card className="max-w-2xl space-y-5">
          {storeQuery.isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-10 w-56" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="space-y-5"
              noValidate
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
                  <Store className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    General Storefront
                  </h2>
                  <p className="text-xs text-slate-500">
                    Defaults used when creating new carts, regions, and channels.
                  </p>
                </div>
              </div>

              <Field
                label="Store Name"
                required
                error={form.formState.errors.name?.message}
              >
                <Input {...form.register("name")} />
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Default Currency (ISO3)"
                  required
                  error={form.formState.errors.defaultCurrencyCode?.message}
                >
                  <Input maxLength={3} {...form.register("defaultCurrencyCode")} />
                </Field>
                <Field
                  label="Supported Currencies"
                  hint="Comma-separated 3-letter codes (e.g. usd, mmk)"
                  error={form.formState.errors.supportedCurrencies?.message}
                >
                  <Input {...form.register("supportedCurrencies")} />
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Default Region">
                  <Controller
                    control={form.control}
                    name="defaultRegionId"
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                        options={regionOptions}
                      />
                    )}
                  />
                </Field>

                <Field label="Default Sales Channel">
                  <Controller
                    control={form.control}
                    name="defaultSalesChannelId"
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                        options={channelOptions}
                      />
                    )}
                  />
                </Field>

                <Field label="Default Stock Location">
                  <Controller
                    control={form.control}
                    name="defaultLocationId"
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                        options={locationOptions}
                      />
                    )}
                  />
                </Field>
              </div>

              <PermissionGate permission="settings:manage">
                <div className="flex justify-end pt-2">
                  <Button type="submit" disabled={saveMutation.isPending}>
                    {saveMutation.isPending ? "Saving..." : "Save Store Profile"}
                  </Button>
                </div>
              </PermissionGate>
            </form>
          )}
        </Card>
      )}

      <PluginSlot name="settings.details.after" />
    </div>
  );
}
