import { Checkbox as BaseCheckbox } from "@base-ui/react/checkbox";
import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "./utils.js";

export interface CheckboxProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label?: ReactNode;
  description?: string;
  disabled?: boolean;
  className?: string;
}

export function Checkbox({
  checked,
  onCheckedChange,
  label,
  description,
  disabled,
  className,
}: CheckboxProps) {
  return (
    <label
      className={cn(
        "inline-flex cursor-pointer items-start gap-2.5 select-none",
        disabled && "cursor-not-allowed opacity-50",
        className,
      )}
    >
      <BaseCheckbox.Root
        checked={checked}
        onCheckedChange={(next) => onCheckedChange(Boolean(next))}
        disabled={disabled}
        className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-md bg-white ring-1 ring-slate-300 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 data-[checked]:bg-slate-900 data-[checked]:ring-slate-900"
      >
        <BaseCheckbox.Indicator className="flex items-center justify-center text-white">
          <Check className="h-3 w-3 stroke-[2.5]" />
        </BaseCheckbox.Indicator>
      </BaseCheckbox.Root>
      {(label || description) && (
        <span className="text-sm leading-snug text-slate-700">
          {label && <span className="block">{label}</span>}
          {description && <span className="block text-xs text-slate-400">{description}</span>}
        </span>
      )}
    </label>
  );
}

export { BaseCheckbox };
