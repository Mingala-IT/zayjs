import { Toast as BaseToast } from "@base-ui/react/toast";
import { CheckCircle2, Info, TriangleAlert, X, XCircle } from "lucide-react";
import { useCallback, type ReactNode } from "react";
import { cn } from "../../utils.js";

export type ToastType = "success" | "error" | "warning" | "info";

export type ToastPosition =
  | "top-center"
  | "top-right"
  | "top-left"
  | "bottom-center"
  | "bottom-right"
  | "bottom-left";

export interface ToastOptions {
  type: ToastType;
  title: string;
  description?: string;
}

export interface ToastProviderProps {
  children: ReactNode;
  position?: ToastPosition;
  timeout?: number;
}

const POSITION_CLASSES: Record<ToastPosition, string> = {
  "top-center": "top-4 left-1/2 -translate-x-1/2 sm:top-5",
  "top-right": "top-4 right-4 sm:top-5 sm:right-5",
  "top-left": "top-4 left-4 sm:top-5 sm:left-5",
  "bottom-center": "bottom-4 left-1/2 -translate-x-1/2 sm:bottom-5",
  "bottom-right": "right-4 bottom-4 sm:right-5 sm:bottom-5",
  "bottom-left": "bottom-4 left-4 sm:bottom-5 sm:left-5",
};

function ToastViewportRenderer({ position }: { position: ToastPosition }) {
  const { toasts } = BaseToast.useToastManager();

  return (
    <BaseToast.Portal>
      <BaseToast.Viewport
        className={cn(
          "fixed z-60 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2 outline-none",
          POSITION_CLASSES[position],
        )}
      >
        {toasts.map((t) => {
          const toastType = (t.type as ToastType | undefined) ?? "info";
          return (
            <BaseToast.Root
              key={t.id}
              toast={t}
              className="flex items-start gap-3 rounded-2xl bg-white p-4 shadow-lg ring-1 ring-slate-900/10"
            >
              {toastType === "success" && (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              )}
              {toastType === "error" && (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              )}
              {toastType === "warning" && (
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              )}
              {toastType === "info" && (
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              )}
              <div className="min-w-0 flex-1">
                {t.title && (
                  <BaseToast.Title className="text-sm font-semibold text-slate-900">
                    {t.title}
                  </BaseToast.Title>
                )}
                {t.description && (
                  <BaseToast.Description className="mt-0.5 text-xs text-slate-500">
                    {t.description}
                  </BaseToast.Description>
                )}
              </div>
              <BaseToast.Close
                aria-label="Dismiss notification"
                className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </BaseToast.Close>
            </BaseToast.Root>
          );
        })}
      </BaseToast.Viewport>
    </BaseToast.Portal>
  );
}

export function ToastProvider({
  children,
  position = "top-center",
  timeout = 4000,
}: ToastProviderProps) {
  return (
    <BaseToast.Provider timeout={timeout}>
      {children}
      <ToastViewportRenderer position={position} />
    </BaseToast.Provider>
  );
}

export function useToast() {
  const manager = BaseToast.useToastManager();
  const toast = useCallback(
    (opts: ToastOptions) => {
      manager.add({
        title: opts.title,
        description: opts.description,
        type: opts.type,
      });
    },
    [manager],
  );
  return { toast };
}
