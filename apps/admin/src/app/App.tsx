import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import {
  PluginRegistryProvider,
  type ReactAdminExtension,
} from "@zay/admin-sdk";
import { ToastProvider } from "@zay/ui";
import { AuthProvider } from "@/features/auth/context/AuthProvider";
import { queryClient } from "./query-client";
import { AdminRouter } from "./router";

const ADMIN_EXTENSIONS: ReactAdminExtension[] = [
  // Register external npm plugin Admin UI extensions here
];

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <PluginRegistryProvider extensions={ADMIN_EXTENSIONS}>
            <BrowserRouter>
              <AdminRouter />
            </BrowserRouter>
          </PluginRegistryProvider>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
