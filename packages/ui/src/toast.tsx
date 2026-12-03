import { Toast as BaseToast } from "@base-ui/react/toast";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";
import { useCallback, type ReactNode } from "react";

export type ToastType = "success" | "error" | "info";

export interface ToastOptions {
  type: ToastType;
  title: string;
  description?: string;
}

function ToastViewportRenderer() {
  const { toasts } = BaseToast.useToastManager();

  return (
    <BaseToast.Portal>
      <BaseToast.Viewport className="fixed right-5 bottom-5 z-60 flex w-88 max-w-[calc(100vw-2.5rem)] flex-col gap-2 outline-none">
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

export function ToastProvider({ children }: { children: ReactNode }) {
  return (
    <BaseToast.Provider timeout={4000}>
      {children}
      <ToastViewportRenderer />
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
