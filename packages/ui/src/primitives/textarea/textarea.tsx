import { forwardRef, type TextareaHTMLAttributes } from "react";
import { cn } from "../../utils.js";
import { CONTROL_BASE_CLASSES, type ControlSize } from "../input/input.js";

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  size?: ControlSize;
  invalid?: boolean;
}

const SIZE_CLASSES: Record<ControlSize, string> = {
  sm: "px-2.5 py-1.5 text-xs",
  md: "px-3.5 py-2 text-sm",
  lg: "px-4 py-2.5 text-base",
};

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { className, size = "md", invalid, "aria-invalid": ariaInvalid, ...props },
  ref,
) {
  const isInvalid = Boolean(invalid || ariaInvalid === true || ariaInvalid === "true");

  return (
    <textarea
      ref={ref}
      aria-invalid={isInvalid || undefined}
      data-invalid={isInvalid ? "" : undefined}
      className={cn(CONTROL_BASE_CLASSES, SIZE_CLASSES[size], className)}
      {...props}
    />
  );
});
