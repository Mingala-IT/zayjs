import { Combobox as BaseCombobox } from "@base-ui/react/combobox";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "../../utils.js";

export interface ComboboxOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface ComboboxProps {
  options: ComboboxOption[];
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string | null) => void;
  placeholder?: string;
  emptyMessage?: string;
  disabled?: boolean;
  invalid?: boolean;
  "aria-label"?: string;
  className?: string;
}

export function Combobox({
  options,
  value,
  defaultValue,
  onValueChange,
  placeholder = "Search...",
  emptyMessage = "No results found.",
  disabled,
  invalid,
  "aria-label": ariaLabel,
  className,
}: ComboboxProps) {
  return (
    <BaseCombobox.Root
      items={options}
      value={value !== undefined ? (options.find((o) => o.value === value) ?? null) : undefined}
      defaultValue={
        defaultValue !== undefined
          ? (options.find((o) => o.value === defaultValue) ?? null)
          : undefined
      }
      onValueChange={(next) => {
        onValueChange?.(next ? next.value : null);
      }}
      itemToStringLabel={(item) => item?.label ?? ""}
      disabled={disabled}
    >
      <div
        data-invalid={invalid ? "" : undefined}
        className={cn(
          "relative flex w-full items-center rounded-xl bg-slate-50 ring-1 ring-slate-900/10 focus-within:bg-white focus-within:ring-2 focus-within:ring-slate-900 data-[invalid]:ring-rose-500",
          className,
        )}
      >
        <BaseCombobox.Input
          placeholder={placeholder}
          aria-label={ariaLabel}
          aria-invalid={invalid || undefined}
          className="h-9 w-full bg-transparent pr-8 pl-3.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 disabled:cursor-not-allowed disabled:opacity-50"
        />
        <BaseCombobox.Trigger
          aria-label="Toggle options"
          className="absolute right-1.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </BaseCombobox.Trigger>
      </div>

      <BaseCombobox.Portal>
        <BaseCombobox.Positioner sideOffset={6} className="z-50 outline-none">
          <BaseCombobox.Popup className="max-h-64 min-w-[var(--anchor-width)] overflow-y-auto rounded-xl bg-white p-1.5 shadow-xl ring-1 ring-slate-900/10 outline-none">
            <BaseCombobox.Empty className="px-3 py-2 text-xs text-slate-400">
              {emptyMessage}
            </BaseCombobox.Empty>
            <BaseCombobox.List>
              {(item: ComboboxOption) => (
                <BaseCombobox.Item
                  key={item.value}
                  value={item}
                  disabled={item.disabled}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none transition data-[highlighted]:bg-slate-100 data-[highlighted]:text-slate-900 data-[selected]:font-semibold data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40"
                >
                  <span>{item.label}</span>
                  <BaseCombobox.ItemIndicator className="text-indigo-600">
                    <Check className="h-3.5 w-3.5" />
                  </BaseCombobox.ItemIndicator>
                </BaseCombobox.Item>
              )}
            </BaseCombobox.List>
          </BaseCombobox.Popup>
        </BaseCombobox.Positioner>
      </BaseCombobox.Portal>
    </BaseCombobox.Root>
  );
}
