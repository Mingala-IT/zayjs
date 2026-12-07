import { zodResolver } from "@hookform/resolvers/zod";
import { Link2, MapPin, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { PermissionGate } from "@zay/admin-sdk";
import type { SalesChannelDTO, StockLocationDTO } from "@zay/types";
import {
  Badge,
  Button,
  Checkbox,
  Combobox,
  type ComboboxOption,
  Drawer,
  Field,
  Input,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from "@zay/ui";
import { useProductsList } from "@/features/products/hooks/useProducts";
import { DataTable, type DataTableColumn } from "@/shared/components/DataTable";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import {
  useSalesChannelMutations,
  useSalesChannelsList,
  useStockLocationMutations,
  useStockLocationsList,
} from "../hooks/useSettings";
import {
  salesChannelFormSchema,
  stockLocationFormSchema,
  type SalesChannelFormValues,
  type StockLocationFormValues,
} from "../schemas/settings.schema";

export function SalesChannelsSettingsPage() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [linkChannel, setLinkChannel] = useState<SalesChannelDTO | null>(null);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [selectedProductOption, setSelectedProductOption] =
    useState<ComboboxOption | null>(null);
  const [productSearch, setProductSearch] = useState("");
  const debouncedProductSearch = useDebouncedValue(productSearch.trim(), 250);

  const channelsQuery = useSalesChannelsList();
  const productsQuery = useProductsList(
    { q: debouncedProductSearch || undefined, limit: 20 },
    Boolean(linkChannel),
  );
  const { createMutation, linkProductMutation, deleteMutation } =
    useSalesChannelMutations();

  const form = useForm<SalesChannelFormValues>({
    resolver: zodResolver(salesChannelFormSchema),
    defaultValues: { name: "", description: "", isDefault: false },
  });

  useEffect(() => {
    if (drawerOpen) form.reset({ name: "", description: "", isDefault: false });
  }, [drawerOpen, form]);

  async function onCreate(vals: SalesChannelFormValues) {
    await createMutation.mutateAsync({
      name: vals.name,
      description: vals.description || null,
      isDefault: vals.isDefault,
    });
    setDrawerOpen(false);
  }

  async function onLink() {
    if (!linkChannel || !selectedProductId) return;
    await linkProductMutation.mutateAsync({
      channelId: linkChannel.id,
      productId: selectedProductId,
    });
    setLinkChannel(null);
    setSelectedProductId("");
  }

  const columns: DataTableColumn<SalesChannelDTO>[] = [
    {
      key: "name",
      header: "Sales Channel",
      render: (sc) => (
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
            <ShoppingBag className="h-4 w-4" />
          </div>
          <div>
            <p className="font-medium text-slate-900">{sc.name}</p>
            {sc.description && (
              <p className="text-xs text-slate-500">{sc.description}</p>
            )}
          </div>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (sc) => (
        <div className="flex gap-1.5">
          <StatusBadge status={sc.isDisabled ? "inactive" : "active"} />
          {sc.isDefault && <Badge variant="accent">Default</Badge>}
        </div>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (sc) => (
        <PermissionGate permission="products:write">
          <div className="flex items-center justify-end gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setLinkChannel(sc);
                setSelectedProductId("");
              }}
            >
              <Link2 className="h-3.5 w-3.5" />
              Link Product
            </Button>
            {!sc.isDefault && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => deleteMutation.mutate(sc.id)}
              >
                <Trash2 className="h-3.5 w-3.5 text-rose-500" />
              </Button>
            )}
          </div>
        </PermissionGate>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales Channels"
        description="Choose where products are sold."
        actions={
          <PermissionGate permission="products:write">
            <Button onClick={() => setDrawerOpen(true)}>
              <Plus className="h-4 w-4" />
              Create Channel
            </Button>
          </PermissionGate>
        }
      />

      <DataTable
        rows={channelsQuery.data?.sales_channels ?? []}
        columns={columns}
        rowKey={(s) => s.id}
        loading={channelsQuery.isLoading}
        error={channelsQuery.error}
        onRetry={() => void channelsQuery.refetch()}
        emptyTitle="No sales channels"
        emptyDescription="Create a sales channel to publish products."
      />

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Create Sales Channel"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDrawerOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="sales-channel-form"
              disabled={createMutation.isPending}
            >
              {createMutation.isPending ? "Creating..." : "Create Channel"}
            </Button>
          </>
        }
      >
        <form
          id="sales-channel-form"
          onSubmit={form.handleSubmit(onCreate)}
          className="space-y-4"
          noValidate
        >
          <Field
            label="Channel Name"
            required
            error={form.formState.errors.name?.message}
          >
            <Input {...form.register("name")} placeholder="e.g. Mobile App Storefront" />
          </Field>
          <Field label="Description">
            <Textarea rows={2} {...form.register("description")} />
          </Field>
          <Controller
            control={form.control}
            name="isDefault"
            render={({ field }) => (
              <Checkbox
                checked={field.value}
                onCheckedChange={field.onChange}
                label="Set as default channel"
              />
            )}
          />
        </form>
      </Drawer>

      <Drawer
        open={Boolean(linkChannel)}
        onClose={() => setLinkChannel(null)}
        title="Link Product to Sales Channel"
        description={linkChannel ? `Channel: ${linkChannel.name}` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setLinkChannel(null)}>
              Cancel
            </Button>
            <Button
              disabled={!selectedProductId || linkProductMutation.isPending}
              onClick={() => void onLink()}
            >
              {linkProductMutation.isPending ? "Linking..." : "Link Product"}
            </Button>
          </>
        }
      >
        <Field label="Select Product">
          <Combobox
            aria-label="Select Product"
            filterMode="server"
            value={selectedProductId || null}
            selectedOption={selectedProductOption}
            loading={productsQuery.isFetching}
            onInputValueChange={setProductSearch}
            onValueChange={(nextId) => {
              setSelectedProductId(nextId ?? "");
              const matched = (productsQuery.data?.products ?? []).find(
                (p) => p.id === nextId,
              );
              setSelectedProductOption(
                matched ? { value: matched.id, label: matched.title } : null,
              );
            }}
            options={(productsQuery.data?.products ?? []).map((p) => ({
              value: p.id,
              label: p.title,
            }))}
            placeholder="Search products by title or SKU..."
            emptyMessage="No matching products."
          />
        </Field>
      </Drawer>
    </div>
  );
}

export function LocationsSettingsPage() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [linkLocation, setLinkLocation] = useState<StockLocationDTO | null>(null);
  const [selectedChannelId, setSelectedChannelId] = useState("");

  const locationsQuery = useStockLocationsList();
  const channelsQuery = useSalesChannelsList(Boolean(linkLocation));
  const { createMutation, linkChannelMutation, deleteMutation } =
    useStockLocationMutations();

  const form = useForm<StockLocationFormValues>({
    resolver: zodResolver(stockLocationFormSchema),
    defaultValues: { name: "", address1: "", city: "", countryCode: "us" },
  });

  useEffect(() => {
    if (drawerOpen) form.reset({ name: "", address1: "", city: "", countryCode: "us" });
  }, [drawerOpen, form]);

  async function onCreate(vals: StockLocationFormValues) {
    await createMutation.mutateAsync({
      name: vals.name,
      address:
        vals.address1 && vals.city
          ? {
              address1: vals.address1,
              city: vals.city,
              countryCode: vals.countryCode.toLowerCase() || "us",
            }
          : null,
    });
    setDrawerOpen(false);
  }

  async function onLink() {
    if (!linkLocation || !selectedChannelId) return;
    await linkChannelMutation.mutateAsync({
      locationId: linkLocation.id,
      channelId: selectedChannelId,
    });
    setLinkLocation(null);
    setSelectedChannelId("");
  }

  const columns: DataTableColumn<StockLocationDTO>[] = [
    {
      key: "name",
      header: "Warehouse / Location",
      render: (loc) => (
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
            <MapPin className="h-4 w-4" />
          </div>
          <div>
            <p className="font-medium text-slate-900">{loc.name}</p>
            <p className="text-xs text-slate-500">
              {loc.address
                ? `${loc.address.address1}, ${loc.address.city} (${loc.address.countryCode.toUpperCase()})`
                : "No address set"}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (loc) => (
        <PermissionGate permission="inventory:write">
          <div className="flex items-center justify-end gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setLinkLocation(loc);
                setSelectedChannelId("");
              }}
            >
              <Link2 className="h-3.5 w-3.5" />
              Link Channel
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => deleteMutation.mutate(loc.id)}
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
        title="Stock Locations"
        description="Manage warehouses and fulfillment locations."
        actions={
          <PermissionGate permission="inventory:write">
            <Button onClick={() => setDrawerOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Location
            </Button>
          </PermissionGate>
        }
      />

      <DataTable
        rows={locationsQuery.data?.stock_locations ?? []}
        columns={columns}
        rowKey={(l) => l.id}
        loading={locationsQuery.isLoading}
        error={locationsQuery.error}
        onRetry={() => void locationsQuery.refetch()}
        emptyTitle="No stock locations"
        emptyDescription="Add a warehouse location to track inventory."
      />

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Add Stock Location"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDrawerOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="location-form"
              disabled={createMutation.isPending}
            >
              {createMutation.isPending ? "Saving..." : "Create Location"}
            </Button>
          </>
        }
      >
        <form
          id="location-form"
          onSubmit={form.handleSubmit(onCreate)}
          className="space-y-4"
          noValidate
        >
          <Field
            label="Warehouse Name"
            required
            error={form.formState.errors.name?.message}
          >
            <Input {...form.register("name")} placeholder="e.g. Yangon Fulfillment Hub" />
          </Field>
          <Field label="Street Address">
            <Input {...form.register("address1")} placeholder="123 Industrial Zone" />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="City">
              <Input {...form.register("city")} />
            </Field>
            <Field label="Country ISO2">
              <Input maxLength={2} {...form.register("countryCode")} />
            </Field>
          </div>
        </form>
      </Drawer>

      <Drawer
        open={Boolean(linkLocation)}
        onClose={() => setLinkLocation(null)}
        title="Link Location to Sales Channel"
        description={linkLocation ? `Warehouse: ${linkLocation.name}` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setLinkLocation(null)}>
              Cancel
            </Button>
            <Button
              disabled={!selectedChannelId || linkChannelMutation.isPending}
              onClick={() => void onLink()}
            >
              {linkChannelMutation.isPending ? "Linking..." : "Link Channel"}
            </Button>
          </>
        }
      >
        <Field label="Select Sales Channel">
          <Select
            value={selectedChannelId}
            onValueChange={setSelectedChannelId}
            options={(channelsQuery.data?.sales_channels ?? []).map((sc) => ({
              value: sc.id,
              label: sc.name,
            }))}
            placeholder="Choose channel..."
          />
        </Field>
      </Drawer>
    </div>
  );
}
