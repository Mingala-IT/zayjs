import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import type { ReactNode } from "react";
import { cn } from "./utils.js";

export interface DialogModalProps {
  open: boolean;
  onClose: () => void;
  ariaLabel?: string;
  className?: string;
  children: ReactNode;
}

export function DialogModal({
  open,
  onClose,
  ariaLabel,
  className,
  children,
}: DialogModalProps) {
  return (
    <BaseDialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="fixed inset-0 z-50 bg-slate-900/30 backdrop-blur-[2px]" />
        <BaseDialog.Popup
          aria-label={ariaLabel}
          className={cn(
            "fixed top-10 left-1/2 z-50 max-h-[calc(100dvh-5rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 overflow-y-auto rounded-2xl bg-white shadow-2xl ring-1 ring-slate-900/10 outline-none sm:top-24",
            className,
          )}
        >
          {children}
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}

export { BaseDialog };
