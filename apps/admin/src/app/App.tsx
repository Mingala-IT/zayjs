import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { PluginRegistryProvider } from "@zay/admin-sdk";
import { ToastProvider } from "@zay/ui";
import { discoveredAdminExtensions } from "virtual:zay-admin-extensions";
import { AuthProvider } from "@/features/auth/context/AuthProvider";
import { queryClient } from "./query-client";
import { AdminRouter } from "./router";

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <PluginRegistryProvider extensions={discoveredAdminExtensions}>
            <BrowserRouter>
              <AdminRouter />
            </BrowserRouter>
          </PluginRegistryProvider>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
