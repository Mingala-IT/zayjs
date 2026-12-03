import { Input as BaseInput } from "@base-ui/react/input";
import { forwardRef, type ComponentPropsWithoutRef, type TextareaHTMLAttributes } from "react";
import { cn } from "./utils.js";

const CONTROL_BASE_CLASSES =
  "w-full rounded-xl bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 ring-1 ring-slate-900/10 transition focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 data-[invalid]:ring-rose-500 aria-[invalid=true]:ring-rose-500 disabled:cursor-not-allowed disabled:opacity-50";

export type InputProps = ComponentPropsWithoutRef<typeof BaseInput>;

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, ...props },
  ref,
) {
  return <BaseInput ref={ref} className={cn(CONTROL_BASE_CLASSES, className)} {...props} />;
});

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement>;

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { className, ...props },
  ref,
) {
  return <textarea ref={ref} className={cn(CONTROL_BASE_CLASSES, className)} {...props} />;
});
