import { forwardRef, type InputHTMLAttributes } from "react";
import { Badge } from "../../data-display/badge/badge.js";
import { CONTROL_BASE_CLASSES } from "../../primitives/input/input.js";
import { cn } from "../../utils.js";

export interface PriceDisplayProps {
  amount: number;
  currencyCode: string;
  originalAmount?: number | null;
  decimalDigits?: number;
  locale?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

function formatMoney(
  minorAmount: number,
  currencyCode: string,
  decimalDigits: number,
  locale: string,
): string {
  const divisor = 10 ** decimalDigits;
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currencyCode.toUpperCase(),
      minimumFractionDigits: decimalDigits,
      maximumFractionDigits: decimalDigits,
    }).format(minorAmount / divisor);
  } catch {
    return `${currencyCode.toUpperCase()} ${(minorAmount / divisor).toFixed(decimalDigits)}`;
  }
}

export function PriceDisplay({
  amount,
  currencyCode,
  originalAmount,
  decimalDigits = 2,
  locale = "en-US",
  size = "md",
  className,
}: PriceDisplayProps) {
  const hasDiscount = typeof originalAmount === "number" && originalAmount > amount;
  const sizeClass =
    size === "sm" ? "text-xs" : size === "lg" ? "text-lg" : "text-sm";

  return (
    <span className={cn("inline-flex items-baseline gap-2 tabular-nums", sizeClass, className)}>
      <span className="font-semibold text-slate-900">
        {formatMoney(amount, currencyCode, decimalDigits, locale)}
      </span>
      {hasDiscount && (
        <span className="text-xs text-slate-400 line-through">
          {formatMoney(originalAmount, currencyCode, decimalDigits, locale)}
        </span>
      )}
    </span>
  );
}

export interface DiscountBadgeProps {
  percentage?: number;
  label?: string;
  className?: string;
}

export function DiscountBadge({ percentage, label, className }: DiscountBadgeProps) {
  const text = label ?? (typeof percentage === "number" ? `-${percentage}%` : "Sale");
  return (
    <Badge variant="danger" size="sm" className={className}>
      {text}
    </Badge>
  );
}

export interface CurrencyInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "onChange"> {
  currencySymbol?: string;
  currencyCode?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  invalid?: boolean;
}

export const CurrencyInput = forwardRef<HTMLInputElement, CurrencyInputProps>(
  function CurrencyInput(
    {
      currencySymbol = "$",
      currencyCode,
      value,
      onValueChange,
      invalid,
      className,
      "aria-invalid": ariaInvalid,
      ...props
    },
    ref,
  ) {
    const isInvalid = Boolean(invalid || ariaInvalid === true || ariaInvalid === "true");

    return (
      <div className={cn("relative flex w-full items-center", className)}>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 text-xs font-medium text-slate-500"
        >
          {currencySymbol}
        </span>
        <input
          ref={ref}
          type="text"
          inputMode="decimal"
          value={value}
          onChange={(e) => onValueChange?.(e.target.value)}
          aria-invalid={isInvalid || undefined}
          data-invalid={isInvalid ? "" : undefined}
          className={cn(
            CONTROL_BASE_CLASSES,
            "py-2 pr-14 pl-8 text-sm tabular-nums",
          )}
          {...props}
        />
        {currencyCode && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-3 text-[11px] font-semibold text-slate-400 uppercase"
          >
            {currencyCode}
          </span>
        )}
      </div>
    );
  },
);
