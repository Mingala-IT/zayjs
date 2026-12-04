import { Input as BaseInput } from "@base-ui/react/input";
import { forwardRef, type ComponentPropsWithoutRef } from "react";
import { cn } from "../../utils.js";

export type ControlSize = "sm" | "md" | "lg";

export interface InputProps extends Omit<ComponentPropsWithoutRef<typeof BaseInput>, "size"> {
  size?: ControlSize;
  invalid?: boolean;
}

const SIZE_CLASSES: Record<ControlSize, string> = {
  sm: "px-2.5 py-1.5 text-xs",
  md: "px-3.5 py-2 text-sm",
  lg: "px-4 py-2.5 text-base",
};

export const CONTROL_BASE_CLASSES =
  "w-full rounded-xl bg-slate-50 text-slate-900 placeholder:text-slate-400 ring-1 ring-slate-900/10 transition focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 data-[invalid]:ring-rose-500 aria-[invalid=true]:ring-rose-500 disabled:cursor-not-allowed disabled:opacity-50";

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, size = "md", invalid, "aria-invalid": ariaInvalid, ...props },
  ref,
) {
  const isInvalid = Boolean(invalid || ariaInvalid === true || ariaInvalid === "true");

  return (
    <BaseInput
      ref={ref}
      aria-invalid={isInvalid || undefined}
      data-invalid={isInvalid ? "" : undefined}
      className={cn(CONTROL_BASE_CLASSES, SIZE_CLASSES[size], className)}
      {...props}
    />
  );
});
