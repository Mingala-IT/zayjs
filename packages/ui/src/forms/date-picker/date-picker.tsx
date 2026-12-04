import { forwardRef, type InputHTMLAttributes } from "react";
import { CONTROL_BASE_CLASSES } from "../../primitives/input/input.js";
import { cn } from "../../utils.js";

export interface DatePickerProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "defaultValue" | "onChange"> {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  invalid?: boolean;
}

export const DatePicker = forwardRef<HTMLInputElement, DatePickerProps>(function DatePicker(
  { className, value, defaultValue, onValueChange, invalid, "aria-invalid": ariaInvalid, ...props },
  ref,
) {
  const isInvalid = Boolean(invalid || ariaInvalid === true || ariaInvalid === "true");

  return (
    <input
      ref={ref}
      type="date"
      value={value}
      defaultValue={defaultValue}
      onChange={(e) => onValueChange?.(e.target.value)}
      aria-invalid={isInvalid || undefined}
      data-invalid={isInvalid ? "" : undefined}
      className={cn(CONTROL_BASE_CLASSES, "px-3.5 py-2 text-sm", className)}
      {...props}
    />
  );
});
