import { useAdminRoutes } from "@zay/admin-sdk";
import { ZayLogo } from "@zay/ui";
import { lazy, Suspense } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "@/features/auth/context/AuthProvider";
import { isStoreOnboardingCompleted } from "@/features/onboarding/constants/onboarding.constants";
import { useStoreSettings } from "@/features/settings/hooks/useSettings";
import { AppShell } from "@/shared/components/layout/AppShell";

const AcceptInvitePage = lazy(() =>
  import("@/features/auth/pages/AcceptInvitePage").then((m) => ({ default: m.AcceptInvitePage })),
);
const ForgotPasswordPage = lazy(() =>
  import("@/features/auth/pages/ForgotPasswordPage").then((m) => ({
    default: m.ForgotPasswordPage,
  })),
);
const LoginPage = lazy(() =>
  import("@/features/auth/pages/LoginPage").then((m) => ({ default: m.LoginPage })),
);
const ResetPasswordPage = lazy(() =>
  import("@/features/auth/pages/ResetPasswordPage").then((m) => ({ default: m.ResetPasswordPage })),
);
const CustomersPage = lazy(() =>
  import("@/features/customers/pages/CustomersPages").then((m) => ({ default: m.CustomersPage })),
);
const CustomerDetailPage = lazy(() =>
  import("@/features/customers/pages/CustomersPages").then((m) => ({
    default: m.CustomerDetailPage,
  })),
);
const CustomerGroupsPage = lazy(() =>
  import("@/features/customers/pages/CustomersPages").then((m) => ({
    default: m.CustomerGroupsPage,
  })),
);
const DashboardPage = lazy(() =>
  import("@/features/dashboard/pages/DashboardPage").then((m) => ({ default: m.DashboardPage })),
);
const InventoryPage = lazy(() =>
  import("@/features/inventory/pages/InventoryPages").then((m) => ({ default: m.InventoryPage })),
);
const ReservationsPage = lazy(() =>
  import("@/features/inventory/pages/InventoryPages").then((m) => ({
    default: m.ReservationsPage,
  })),
);
const OnboardingPage = lazy(() =>
  import("@/features/onboarding/pages/OnboardingPage").then((m) => ({ default: m.OnboardingPage })),
);
const DraftOrdersPage = lazy(() =>
  import("@/features/orders/pages/DraftOrdersPage").then((m) => ({ default: m.DraftOrdersPage })),
);
const OrderDetailPage = lazy(() =>
  import("@/features/orders/pages/OrderDetailPage").then((m) => ({ default: m.OrderDetailPage })),
);
const OrdersPage = lazy(() =>
  import("@/features/orders/pages/OrdersPage").then((m) => ({ default: m.OrdersPage })),
);
const PriceListsPage = lazy(() =>
  import("@/features/price-lists/pages/PriceListsPages").then((m) => ({
    default: m.PriceListsPage,
  })),
);
const PriceListDetailPage = lazy(() =>
  import("@/features/price-lists/pages/PriceListsPages").then((m) => ({
    default: m.PriceListDetailPage,
  })),
);
const CategoriesPage = lazy(() =>
  import("@/features/products/pages/CollectionsAndCategoriesPages").then((m) => ({
    default: m.CategoriesPage,
  })),
);
const CollectionsPage = lazy(() =>
  import("@/features/products/pages/CollectionsAndCategoriesPages").then((m) => ({
    default: m.CollectionsPage,
  })),
);
const ProductDetailPage = lazy(() =>
  import("@/features/products/pages/ProductDetailPage").then((m) => ({
    default: m.ProductDetailPage,
  })),
);
const ProductsPage = lazy(() =>
  import("@/features/products/pages/ProductsPage").then((m) => ({ default: m.ProductsPage })),
);
const PromotionsPage = lazy(() =>
  import("@/features/promotions/pages/PromotionsPage").then((m) => ({ default: m.PromotionsPage })),
);
const CampaignsPage = lazy(() =>
  import("@/features/settings/pages/CatalogAndReasonsPages").then((m) => ({
    default: m.CampaignsPage,
  })),
);
const CatalogTaxonomySettingsPage = lazy(() =>
  import("@/features/settings/pages/CatalogAndReasonsPages").then((m) => ({
    default: m.CatalogTaxonomySettingsPage,
  })),
);
const ReturnAndRefundReasonsPage = lazy(() =>
  import("@/features/settings/pages/CatalogAndReasonsPages").then((m) => ({
    default: m.ReturnAndRefundReasonsPage,
  })),
);
const LocationsSettingsPage = lazy(() =>
  import("@/features/settings/pages/ChannelsAndLocationsPages").then((m) => ({
    default: m.LocationsSettingsPage,
  })),
);
const SalesChannelsSettingsPage = lazy(() =>
  import("@/features/settings/pages/ChannelsAndLocationsPages").then((m) => ({
    default: m.SalesChannelsSettingsPage,
  })),
);
const RegionsSettingsPage = lazy(() =>
  import("@/features/settings/pages/RegionsSettingsPage").then((m) => ({
    default: m.RegionsSettingsPage,
  })),
);
const ApiKeysSettingsPage = lazy(() =>
  import("@/features/settings/pages/SecurityAndKernelPages").then((m) => ({
    default: m.ApiKeysSettingsPage,
  })),
);
const PluginsSettingsPage = lazy(() =>
  import("@/features/settings/pages/SecurityAndKernelPages").then((m) => ({
    default: m.PluginsSettingsPage,
  })),
);
const RolesSettingsPage = lazy(() =>
  import("@/features/settings/pages/SecurityAndKernelPages").then((m) => ({
    default: m.RolesSettingsPage,
  })),
);
const ShippingSettingsPage = lazy(() =>
  import("@/features/settings/pages/ShippingSettingsPage").then((m) => ({
    default: m.ShippingSettingsPage,
  })),
);
const StoreSettingsPage = lazy(() =>
  import("@/features/settings/pages/StoreSettingsPage").then((m) => ({
    default: m.StoreSettingsPage,
  })),
);
const TaxSettingsPage = lazy(() =>
  import("@/features/settings/pages/TaxSettingsPage").then((m) => ({ default: m.TaxSettingsPage })),
);
const UsersSettingsPage = lazy(() =>
  import("@/features/settings/pages/UsersSettingsPage").then((m) => ({
    default: m.UsersSettingsPage,
  })),
);
const WebhooksSettingsPage = lazy(() =>
  import("@/features/settings/pages/WebhooksAndWorkflowsPages").then((m) => ({
    default: m.WebhooksSettingsPage,
  })),
);
const WorkflowExecutionsPage = lazy(() =>
  import("@/features/settings/pages/WebhooksAndWorkflowsPages").then((m) => ({
    default: m.WorkflowExecutionsPage,
  })),
);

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
    <Suspense fallback={<AuthSplash />}>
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

              <Route path="/settings" element={<Navigate to="/settings/store" replace />} />
              <Route path="/settings/store" element={<StoreSettingsPage />} />
              <Route path="/settings/regions" element={<RegionsSettingsPage />} />
              <Route path="/settings/taxes" element={<TaxSettingsPage />} />
              <Route path="/settings/product-types" element={<CatalogTaxonomySettingsPage />} />
              <Route path="/settings/reasons" element={<ReturnAndRefundReasonsPage />} />
              <Route path="/settings/sales-channels" element={<SalesChannelsSettingsPage />} />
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
    </Suspense>
  );
}
