import { zodResolver } from "@hookform/resolvers/zod";
import { Globe, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { PermissionGate } from "@zay/admin-sdk";
import type { RegionDTO } from "@zay/types";
import { DEFAULT_CURRENCY_CODE, getCountryPreset } from "@zay/utils";
import {
  Badge,
  Button,
  Checkbox,
  Drawer,
  Field,
  Input,
  PageHeader,
  Textarea,
} from "@zay/ui";
import { DataTable, type DataTableColumn } from "@/shared/components/DataTable";
import { useRegionMutations, useRegionsList } from "../hooks/useSettings";
import { regionFormSchema, type RegionFormValues } from "../schemas/settings.schema";

function parseCountriesCsv(csv: string) {
  return csv
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((entry) => {
      const [iso2Raw, nameRaw] = entry.split(":");
      const iso2 = (iso2Raw ?? "").trim().toLowerCase().slice(0, 2);
      const preset = getCountryPreset(iso2);
      const name = (nameRaw ?? preset?.name ?? iso2.toUpperCase()).trim();
      return { iso2, iso3: preset?.iso3, name, displayName: name };
    })
    .filter((c) => c.iso2.length === 2);
}

export function RegionsSettingsPage() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<RegionDTO | null>(null);

  const { data, isLoading, error, refetch } = useRegionsList();
  const { saveMutation, deleteMutation } = useRegionMutations();

  const form = useForm<RegionFormValues>({
    resolver: zodResolver(regionFormSchema),
    defaultValues: {
      name: "",
      currencyCode: DEFAULT_CURRENCY_CODE,
      countriesCsv: "mm:Myanmar, th:Thailand",
      taxInclusive: false,
      automaticTaxes: true,
    },
  });

  useEffect(() => {
    if (!drawerOpen) return;
    form.reset({
      name: editing?.name ?? "",
      currencyCode: editing?.currencyCode ?? DEFAULT_CURRENCY_CODE,
      countriesCsv: editing
        ? editing.countries.map((c) => `${c.iso2}:${c.name}`).join(", ")
        : "mm:Myanmar, th:Thailand",
      taxInclusive: editing?.taxInclusive ?? false,
      automaticTaxes: editing?.automaticTaxes ?? true,
    });
  }, [drawerOpen, editing, form]);

  async function onSubmit(vals: RegionFormValues) {
    await saveMutation.mutateAsync({
      id: editing?.id,
      payload: {
        name: vals.name,
        currencyCode: vals.currencyCode.toLowerCase(),
        taxInclusive: vals.taxInclusive,
        automaticTaxes: vals.automaticTaxes,
        countries: parseCountriesCsv(vals.countriesCsv),
      },
    });
    setDrawerOpen(false);
    setEditing(null);
  }

  const columns: DataTableColumn<RegionDTO>[] = [
    {
      key: "name",
      header: "Region",
      render: (r) => (
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Globe className="h-4 w-4" />
          </div>
          <div>
            <p className="font-medium text-slate-900">{r.name}</p>
            <p className="text-xs text-slate-500">
              {r.countries.map((c) => c.displayName).join(", ") || "No countries"}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "currency",
      header: "Currency",
      render: (r) => <Badge variant="accent">{r.currencyCode.toUpperCase()}</Badge>,
    },
    {
      key: "tax",
      header: "Tax Rules",
      render: (r) => (
        <div className="flex gap-1.5">
          <Badge variant={r.taxInclusive ? "success" : "neutral"}>
            {r.taxInclusive ? "Tax Inclusive" : "Tax Exclusive"}
          </Badge>
          {r.automaticTaxes && <Badge variant="neutral">Auto Tax</Badge>}
        </div>
      ),
    },
    {
      key: "providers",
      header: "Providers",
      render: (r) => (
        <span className="text-xs text-slate-500">
          {r.paymentProviderIds.join(", ")} · {r.fulfillmentProviderIds.join(", ")}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (r) => (
        <PermissionGate permission="settings:manage">
          <div className="flex items-center justify-end gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setEditing(r);
                setDrawerOpen(true);
              }}
            >
              Edit
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => deleteMutation.mutate(r.id)}
            >
              <Trash2 className="h-3.5 w-3.5 text-rose-500" />
            </Button>
          </div>
        </PermissionGate>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Regions"
        description="Manage currencies, tax rules, and countries."
        actions={
          <PermissionGate permission="settings:manage">
            <Button
              onClick={() => {
                setEditing(null);
                setDrawerOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Create Region
            </Button>
          </PermissionGate>
        }
      />

      <DataTable
        rows={data?.regions ?? []}
        columns={columns}
        rowKey={(r) => r.id}
        loading={isLoading}
        error={error}
        onRetry={() => void refetch()}
        emptyTitle="No regions configured"
        emptyDescription="Add a region to configure store currencies."
      />

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editing ? "Edit Region" : "Create Region"}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDrawerOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="region-form"
              disabled={saveMutation.isPending}
            >
              {saveMutation.isPending
                ? "Saving..."
                : editing
                  ? "Save Region"
                  : "Create Region"}
            </Button>
          </>
        }
      >
        <form
          id="region-form"
          onSubmit={form.handleSubmit(onSubmit)}
          className="space-y-4"
          noValidate
        >
          <Field
            label="Region Name"
            required
            error={form.formState.errors.name?.message}
          >
            <Input {...form.register("name")} placeholder="e.g. Southeast Asia" />
          </Field>
          <Field
            label="Currency Code (ISO3)"
            required
            error={form.formState.errors.currencyCode?.message}
          >
            <Input maxLength={3} {...form.register("currencyCode")} placeholder="usd" />
          </Field>
          <Field
            label="Countries"
            hint="Comma-separated iso2:Name pairs (e.g. mm:Myanmar, th:Thailand)"
          >
            <Textarea rows={2} {...form.register("countriesCsv")} />
          </Field>
          <div className="space-y-2.5 pt-1">
            <Controller
              control={form.control}
              name="taxInclusive"
              render={({ field }) => (
                <Checkbox
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  label="Prices are tax-inclusive"
                />
              )}
            />
            <Controller
              control={form.control}
              name="automaticTaxes"
              render={({ field }) => (
                <Checkbox
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  label="Calculate taxes automatically at checkout"
                />
              )}
            />
          </div>
        </form>
      </Drawer>
    </div>
  );
}
