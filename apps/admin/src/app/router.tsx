import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { useAdminRoutes } from "@zay/admin-sdk";
import { ZayLogo } from "@zay/ui";
import { useAuth } from "@/features/auth/context/AuthProvider";
import { AcceptInvitePage } from "@/features/auth/pages/AcceptInvitePage";
import { ForgotPasswordPage } from "@/features/auth/pages/ForgotPasswordPage";
import { LoginPage } from "@/features/auth/pages/LoginPage";
import { ResetPasswordPage } from "@/features/auth/pages/ResetPasswordPage";
import {
  CustomerDetailPage,
  CustomerGroupsPage,
  CustomersPage,
} from "@/features/customers/pages/CustomersPages";
import { DashboardPage } from "@/features/dashboard/pages/DashboardPage";
import {
  InventoryPage,
  ReservationsPage,
} from "@/features/inventory/pages/InventoryPages";
import { isStoreOnboardingCompleted } from "@/features/onboarding/constants/onboarding.constants";
import { OnboardingPage } from "@/features/onboarding/pages/OnboardingPage";
import { useStoreSettings } from "@/features/settings/hooks/useSettings";
import { DraftOrdersPage } from "@/features/orders/pages/DraftOrdersPage";
import { OrderDetailPage } from "@/features/orders/pages/OrderDetailPage";
import { OrdersPage } from "@/features/orders/pages/OrdersPage";
import {
  PriceListDetailPage,
  PriceListsPage,
} from "@/features/price-lists/pages/PriceListsPages";
import {
  CategoriesPage,
  CollectionsPage,
} from "@/features/products/pages/CollectionsAndCategoriesPages";
import { ProductDetailPage } from "@/features/products/pages/ProductDetailPage";
import { ProductsPage } from "@/features/products/pages/ProductsPage";
import { PromotionsPage } from "@/features/promotions/pages/PromotionsPage";
import {
  CampaignsPage,
  CatalogTaxonomySettingsPage,
  ReturnAndRefundReasonsPage,
} from "@/features/settings/pages/CatalogAndReasonsPages";
import {
  LocationsSettingsPage,
  SalesChannelsSettingsPage,
} from "@/features/settings/pages/ChannelsAndLocationsPages";
import { RegionsSettingsPage } from "@/features/settings/pages/RegionsSettingsPage";
import {
  ApiKeysSettingsPage,
  PluginsSettingsPage,
  RolesSettingsPage,
} from "@/features/settings/pages/SecurityAndKernelPages";
import { ShippingSettingsPage } from "@/features/settings/pages/ShippingSettingsPage";
import { StoreSettingsPage } from "@/features/settings/pages/StoreSettingsPage";
import { TaxSettingsPage } from "@/features/settings/pages/TaxSettingsPage";
import { UsersSettingsPage } from "@/features/settings/pages/UsersSettingsPage";
import {
  WebhooksSettingsPage,
  WorkflowExecutionsPage,
} from "@/features/settings/pages/WebhooksAndWorkflowsPages";
import { AppShell } from "@/shared/components/layout/AppShell";

function AuthSplash() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50">
      <ZayLogo size={40} className="animate-pulse" />
      <p className="text-xs font-medium text-slate-400">Loading workspace...</p>
    </div>
  );
}

function RequireAuth() {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <AuthSplash />;
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }
  return <Outlet />;
}

function RequireOnboarding() {
  const storeQuery = useStoreSettings();

  if (storeQuery.isLoading) return <AuthSplash />;
  if (storeQuery.error) {
    return <Outlet />;
  }
  if (!isStoreOnboardingCompleted(storeQuery.data?.store)) {
    return <Navigate to="/onboarding" replace />;
  }
  return <Outlet />;
}

function PublicOnly() {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <AuthSplash />;
  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }
  return <Outlet />;
}

export function AdminRouter() {
  const pluginRoutes = useAdminRoutes();

  return (
    <Routes>
      <Route element={<PublicOnly />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/invite" element={<AcceptInvitePage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
      </Route>

      <Route element={<RequireAuth />}>
        <Route path="/onboarding" element={<OnboardingPage />} />

        <Route element={<RequireOnboarding />}>
          <Route element={<AppShell />}>
          <Route path="/" element={<DashboardPage />} />

          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/orders/drafts" element={<DraftOrdersPage />} />
          <Route path="/orders/:id" element={<OrderDetailPage />} />

          <Route path="/products" element={<ProductsPage />} />
          <Route path="/products/collections" element={<CollectionsPage />} />
          <Route path="/products/categories" element={<CategoriesPage />} />
          <Route path="/products/:id" element={<ProductDetailPage />} />

          <Route path="/inventory" element={<InventoryPage />} />
          <Route path="/inventory/reservations" element={<ReservationsPage />} />

          <Route path="/customers" element={<CustomersPage />} />
          <Route path="/customers/groups" element={<CustomerGroupsPage />} />
          <Route path="/customers/:id" element={<CustomerDetailPage />} />

          <Route path="/promotions" element={<PromotionsPage />} />
          <Route path="/promotions/campaigns" element={<CampaignsPage />} />
          <Route path="/price-lists" element={<PriceListsPage />} />
          <Route path="/price-lists/:id" element={<PriceListDetailPage />} />

          <Route
            path="/settings"
            element={<Navigate to="/settings/store" replace />}
          />
          <Route path="/settings/store" element={<StoreSettingsPage />} />
          <Route path="/settings/regions" element={<RegionsSettingsPage />} />
          <Route path="/settings/taxes" element={<TaxSettingsPage />} />
          <Route
            path="/settings/product-types"
            element={<CatalogTaxonomySettingsPage />}
          />
          <Route path="/settings/reasons" element={<ReturnAndRefundReasonsPage />} />
          <Route
            path="/settings/sales-channels"
            element={<SalesChannelsSettingsPage />}
          />
          <Route path="/settings/locations" element={<LocationsSettingsPage />} />
          <Route path="/settings/shipping" element={<ShippingSettingsPage />} />
          <Route path="/settings/users" element={<UsersSettingsPage />} />
          <Route path="/settings/roles" element={<RolesSettingsPage />} />
          <Route path="/settings/api-keys" element={<ApiKeysSettingsPage />} />
          <Route path="/settings/webhooks" element={<WebhooksSettingsPage />} />
          <Route path="/settings/workflows" element={<WorkflowExecutionsPage />} />
          <Route path="/settings/plugins" element={<PluginsSettingsPage />} />

            {pluginRoutes.map((route) => {
              const Component = route.component;
              return <Route key={route.id} path={route.path} element={<Component />} />;
            })}
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
