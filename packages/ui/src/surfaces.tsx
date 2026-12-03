import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "./utils.js";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl bg-white p-4 shadow-xs ring-1 ring-slate-900/5 sm:p-6",
        className,
      )}
      {...props}
    />
  );
}

export type BadgeVariant = "neutral" | "success" | "accent" | "warning" | "danger";

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  neutral: "bg-slate-100 text-slate-700",
  success: "bg-emerald-50 text-emerald-700",
  accent: "bg-indigo-50 text-indigo-700",
  warning: "bg-amber-50 text-amber-700",
  danger: "bg-rose-50 text-rose-700",
};

export function Badge({
  className,
  variant = "neutral",
  ...props
}: HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium",
        BADGE_CLASSES[variant],
        className,
      )}
      {...props}
    />
  );
}

const DOT_CLASSES: Record<BadgeVariant, string> = {
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  danger: "bg-rose-500",
  accent: "bg-indigo-500",
  neutral: "bg-slate-400",
};

export function StatusBadge({ status }: { status: string }) {
  const lower = status.toLowerCase();
  const variant: BadgeVariant =
    lower === "published" ||
    lower === "active" ||
    lower === "captured" ||
    lower === "fulfilled" ||
    lower === "completed" ||
    lower === "created"
      ? "success"
      : lower === "authorized" ||
          lower === "partially_fulfilled" ||
          lower === "partially_captured" ||
          lower === "partially_refunded" ||
          lower === "pending"
        ? "warning"
        : lower === "canceled" || lower === "rejected" || lower === "refunded"
          ? "danger"
          : "neutral";

  return (
    <Badge variant={variant}>
      <span className={cn("h-1.5 w-1.5 rounded-full", DOT_CLASSES[variant])} />
      {status.replace(/_/g, " ")}
    </Badge>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">{title}</h1>
        {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <p className="text-sm font-semibold text-slate-900">{title}</p>
      <p className="mt-1 max-w-sm text-xs text-slate-500">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-slate-100", className)} />;
}
