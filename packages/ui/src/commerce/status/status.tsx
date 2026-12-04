import { Badge, type BadgeVariant } from "../../data-display/badge/badge.js";
import { cn } from "../../utils.js";

const DOT_CLASSES: Record<BadgeVariant, string> = {
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  danger: "bg-rose-500",
  accent: "bg-indigo-500",
  neutral: "bg-slate-400",
  outline: "bg-slate-400",
};

export function resolveStatusVariant(status: string): BadgeVariant {
  const lower = status.toLowerCase();
  if (
    lower === "published" ||
    lower === "active" ||
    lower === "captured" ||
    lower === "fulfilled" ||
    lower === "completed" ||
    lower === "created" ||
    lower === "in_stock" ||
    lower === "paid"
  ) {
    return "success";
  }
  if (
    lower === "authorized" ||
    lower === "partially_fulfilled" ||
    lower === "partially_captured" ||
    lower === "partially_refunded" ||
    lower === "pending" ||
    lower === "low_stock"
  ) {
    return "warning";
  }
  if (
    lower === "canceled" ||
    lower === "rejected" ||
    lower === "refunded" ||
    lower === "out_of_stock" ||
    lower === "failed"
  ) {
    return "danger";
  }
  return "neutral";
}

export interface StatusBadgeProps {
  status: string;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const variant = resolveStatusVariant(status);
  const label = status.replace(/_/g, " ");

  return (
    <Badge variant={variant} aria-label={`Status: ${label}`} className={className}>
      <span aria-hidden="true" className={cn("h-1.5 w-1.5 rounded-full", DOT_CLASSES[variant])} />
      <span>{label}</span>
    </Badge>
  );
}

export function OrderStatus({ status, className }: StatusBadgeProps) {
  return <StatusBadge status={status} className={className} />;
}

export function PaymentStatus({ status, className }: StatusBadgeProps) {
  return <StatusBadge status={status} className={className} />;
}

export function InventoryStatus({ status, className }: StatusBadgeProps) {
  return <StatusBadge status={status} className={className} />;
}

export interface StockIndicatorProps {
  quantity: number;
  lowStockThreshold?: number;
  allowBackorder?: boolean;
  className?: string;
}

export function StockIndicator({
  quantity,
  lowStockThreshold = 5,
  allowBackorder = false,
  className,
}: StockIndicatorProps) {
  const status =
    quantity <= 0
      ? allowBackorder
        ? "backorder"
        : "out_of_stock"
      : quantity <= lowStockThreshold
        ? "low_stock"
        : "in_stock";

  const label =
    status === "in_stock"
      ? `${quantity} in stock`
      : status === "low_stock"
        ? `Low stock (${quantity})`
        : status === "backorder"
          ? "Available on backorder"
          : "Out of stock";

  const variant = resolveStatusVariant(status);

  return (
    <Badge variant={variant} className={className}>
      <span aria-hidden="true" className={cn("h-1.5 w-1.5 rounded-full", DOT_CLASSES[variant])} />
      <span>{label}</span>
    </Badge>
  );
}
