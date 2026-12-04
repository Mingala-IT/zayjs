import { forwardRef } from "react";
import { cn } from "../../utils.js";
import { Button, type ButtonProps, type ButtonSize } from "../button/button.js";

export interface IconButtonProps extends Omit<ButtonProps, "aria-label"> {
  "aria-label": string;
}

const ICON_SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-7 w-7 p-0",
  md: "h-9 w-9 p-0",
  lg: "h-10 w-10 p-0",
};

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { className, size = "md", ...props },
  ref,
) {
  return (
    <Button
      ref={ref}
      size={size}
      className={cn(ICON_SIZE_CLASSES[size], className)}
      {...props}
    />
  );
});
