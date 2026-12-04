import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { PluginSlot } from "@zay/admin-sdk";
import type { OrderDTO } from "@zay/types";
import { formatOrderNumber } from "@zay/utils";
import { PageHeader, StatusBadge } from "@zay/ui";
import { DataTable, type DataTableColumn } from "@/shared/components/DataTable";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import { formatDateTime, formatMinorAmount } from "@/shared/lib/format";
import { useOrdersList } from "../hooks/useOrders";

const LIMIT = 15;

const PAYMENT_FILTERS = [
  { value: "", label: "All" },
  { value: "authorized", label: "Authorized" },
  { value: "captured", label: "Captured" },
  { value: "partially_refunded", label: "Part. Refunded" },
  { value: "refunded", label: "Refunded" },
];

const ORDER_COLUMNS: DataTableColumn<OrderDTO>[] = [
  {
    key: "displayId",
    header: "Order",
    render: (o) => (
      <span className="font-semibold tabular-nums text-slate-900">
        {formatOrderNumber(o.displayId)}
      </span>
    ),
  },
  {
    key: "date",
    header: "Date",
    render: (o) => (
      <span className="text-xs text-slate-500">{formatDateTime(o.createdAt)}</span>
    ),
  },
  {
    key: "customer",
    header: "Customer",
    render: (o) => <span className="text-slate-700">{o.email ?? "Guest"}</span>,
  },
  {
    key: "payment",
    header: "Payment",
    render: (o) => <StatusBadge status={o.paymentStatus} />,
  },
  {
    key: "fulfillment",
    header: "Fulfillment",
    render: (o) => <StatusBadge status={o.fulfillmentStatus} />,
  },
  {
    key: "total",
    header: "Total",
    align: "right",
    render: (o) => (
      <span className="font-semibold text-slate-900">
        {formatMinorAmount(o.total, o.currencyCode)}
      </span>
    ),
  },
];

export function OrdersPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("");
  const [offset, setOffset] = useState(0);
  const debouncedSearch = useDebouncedValue(search, 250);

  const { data, isLoading, error, refetch } = useOrdersList({
    q: debouncedSearch,
    paymentStatus: paymentFilter,
    limit: LIMIT,
    offset,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Orders"
        description="View orders, payments, and shipments."
      />

      <PluginSlot name="order.list.before" />

      <DataTable
        rows={data?.orders ?? []}
        count={data?.count ?? 0}
        limit={LIMIT}
        offset={offset}
        loading={isLoading}
        error={error}
        onRetry={() => void refetch()}
        rowKey={(o) => o.id}
        onRowClick={(o) => navigate(`/orders/${o.id}`)}
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setOffset(0);
        }}
        searchPlaceholder="Search by #displayId or email..."
        filters={PAYMENT_FILTERS}
        activeFilter={paymentFilter}
        onFilterChange={(val) => {
          setPaymentFilter(val);
          setOffset(0);
        }}
        onPageChange={setOffset}
        emptyTitle="No orders found"
        emptyDescription="New customer orders will appear right here."
        columns={ORDER_COLUMNS}
      />

      <PluginSlot name="order.list.after" />
    </div>
  );
}
