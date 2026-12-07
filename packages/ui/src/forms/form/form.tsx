import { Form as BaseForm } from "@base-ui/react/form";
import { type ComponentPropsWithoutRef, forwardRef } from "react";
import { cn } from "#utils";

export type FormProps = ComponentPropsWithoutRef<typeof BaseForm>;

export const Form = forwardRef<HTMLFormElement, FormProps>(function Form(
  { className, ...props },
  ref,
) {
  return <BaseForm ref={ref} className={cn("space-y-4", className)} {...props} />;
});
