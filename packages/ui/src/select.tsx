import { Select as BaseSelect } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "./utils.js";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
  size?: "sm" | "md";
}

export function Select({
  value,
  onValueChange,
  options,
  placeholder = "Select...",
  disabled,
  ariaLabel,
  className,
  size = "md",
}: SelectProps) {
  const selectedOption = options.find((opt) => opt.value === value);

  return (
    <BaseSelect.Root
      value={value}
      onValueChange={(next) => {
        if (next !== null) onValueChange(next);
      }}
      disabled={disabled}
    >
      <BaseSelect.Trigger
        aria-label={ariaLabel}
        className={cn(
          "flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl bg-slate-50 text-left text-slate-900 ring-1 ring-slate-900/10 transition hover:bg-slate-100/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
          size === "sm" ? "px-2.5 py-1.5 text-xs" : "px-3.5 py-2 text-sm",
          className,
        )}
      >
        <BaseSelect.Value className="truncate">
          {selectedOption ? selectedOption.label : placeholder}
        </BaseSelect.Value>
        <BaseSelect.Icon className="shrink-0 text-slate-400">
          <ChevronDown className="h-3.5 w-3.5" />
        </BaseSelect.Icon>
      </BaseSelect.Trigger>

      <BaseSelect.Portal>
        <BaseSelect.Positioner sideOffset={6} className="z-50 outline-none">
          <BaseSelect.Popup className="max-h-64 min-w-[var(--anchor-width)] overflow-y-auto rounded-xl bg-white p-1.5 shadow-xl ring-1 ring-slate-900/10 outline-none">
            <BaseSelect.List>
              {options.map((opt) => (
                <BaseSelect.Item
                  key={opt.value}
                  value={opt.value}
                  disabled={opt.disabled}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none transition data-[highlighted]:bg-slate-100 data-[highlighted]:text-slate-900 data-[selected]:font-semibold data-[selected]:text-slate-900 data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40"
                >
                  <BaseSelect.ItemText>{opt.label}</BaseSelect.ItemText>
                  <BaseSelect.ItemIndicator className="text-indigo-600">
                    <Check className="h-3.5 w-3.5" />
                  </BaseSelect.ItemIndicator>
                </BaseSelect.Item>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}

export { BaseSelect };
