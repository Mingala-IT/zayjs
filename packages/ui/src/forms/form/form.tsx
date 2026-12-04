import { Form as BaseForm } from "@base-ui/react/form";
import { forwardRef, type ComponentPropsWithoutRef } from "react";
import { cn } from "../../utils.js";

export type FormProps = ComponentPropsWithoutRef<typeof BaseForm>;

export const Form = forwardRef<HTMLFormElement, FormProps>(function Form(
  { className, ...props },
  ref,
) {
  return <BaseForm ref={ref} className={cn("space-y-4", className)} {...props} />;
});
