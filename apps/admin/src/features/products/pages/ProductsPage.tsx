import { Plus } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { PluginSlot, useCanPermission } from "@zay/admin-sdk";
import type { ProductDTO } from "@zay/types";
import { Badge, Button, PageHeader, StatusBadge } from "@zay/ui";
import { DataTable, type DataTableColumn } from "@/shared/components/DataTable";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import { formatMinorAmount } from "@/shared/lib/format";
import { CreateProductDrawer } from "../components/CreateProductDrawer";
import { useProductsList } from "../hooks/useProducts";

const LIMIT = 15;

const STATUS_FILTERS = [
  { value: "", label: "All" },
  { value: "published", label: "Published" },
  { value: "draft", label: "Draft" },
];

const PRODUCT_COLUMNS: DataTableColumn<ProductDTO>[] = [
  {
    key: "product",
    header: "Product",
    render: (p) => (
      <div className="flex items-center gap-3">
        {p.thumbnail ? (
          <img
            src={p.thumbnail}
            alt={p.title}
            className="h-9 w-9 rounded-lg object-cover ring-1 ring-slate-900/5"
          />
        ) : (
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-xs font-semibold text-slate-400">
            {p.title.charAt(0).toUpperCase()}
          </div>
        )}
        <div>
          <p className="font-medium text-slate-900">{p.title}</p>
          <p className="text-xs text-slate-400">/{p.handle}</p>
        </div>
      </div>
    ),
  },
  {
    key: "status",
    header: "Status",
    render: (p) => <StatusBadge status={p.status} />,
  },
  {
    key: "variants",
    header: "Variants",
    render: (p) => <span className="text-slate-600">{p.variants.length}</span>,
  },
  {
    key: "channels",
    header: "Sales Channels",
    render: (p) => (
      <div className="flex flex-wrap gap-1">
        {(p.salesChannels ?? []).map((sc) => (
          <Badge key={sc.id} variant="accent">
            {sc.name}
          </Badge>
        ))}
      </div>
    ),
  },
  {
    key: "price",
    header: "USD Price",
    align: "right",
    render: (p) => (
      <span className="font-semibold text-slate-900">
        {formatMinorAmount(p.variants[0]?.calculatedPrice?.calculatedAmount, "usd")}
      </span>
    ),
  },
];

export function ProductsPage() {
  const navigate = useNavigate();
  const canWrite = useCanPermission("products:write");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [offset, setOffset] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const debouncedSearch = useDebouncedValue(search, 250);
  const { data, isLoading, error, refetch } = useProductsList({
    q: debouncedSearch,
    status: statusFilter,
    limit: LIMIT,
    offset,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Products"
        description="Manage products, variants, and pricing."
        actions={
          <Button disabled={!canWrite} onClick={() => setDrawerOpen(true)}>
            <Plus className="h-4 w-4" />
            Create Product
          </Button>
        }
      />

      <PluginSlot name="product.list.before" />

      <DataTable
        rows={data?.products ?? []}
        count={data?.count ?? 0}
        limit={LIMIT}
        offset={offset}
        loading={isLoading}
        error={error}
        onRetry={() => void refetch()}
        rowKey={(p) => p.id}
        onRowClick={(p) => navigate(`/products/${p.id}`)}
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setOffset(0);
        }}
        searchPlaceholder="Search products by title, handle, SKU..."
        filters={STATUS_FILTERS}
        activeFilter={statusFilter}
        onFilterChange={(val) => {
          setStatusFilter(val);
          setOffset(0);
        }}
        onPageChange={setOffset}
        emptyTitle="No products found"
        emptyDescription="Add your first product to get started."
        columns={PRODUCT_COLUMNS}
      />

      <PluginSlot name="product.list.after" />

      <CreateProductDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onCreated={(productId) => navigate(`/products/${productId}`)}
      />
    </div>
  );
}
