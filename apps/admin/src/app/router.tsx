import { Navigate, Route, Routes } from "react-router-dom";
import { useAdminRoutes } from "@zay/admin-sdk";
import { LoginPage } from "@/features/auth/pages/LoginPage";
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
  LocationsSettingsPage,
  SalesChannelsSettingsPage,
} from "@/features/settings/pages/ChannelsAndLocationsPages";
import { RegionsSettingsPage } from "@/features/settings/pages/RegionsSettingsPage";
import {
  ApiKeysSettingsPage,
  PluginsSettingsPage,
  RolesSettingsPage,
} from "@/features/settings/pages/SecurityAndKernelPages";
import {
  CampaignsPage,
  CatalogTaxonomySettingsPage,
  ReturnAndRefundReasonsPage,
} from "@/features/settings/pages/CatalogAndReasonsPages";
import { StoreSettingsPage } from "@/features/settings/pages/StoreSettingsPage";
import { ShippingSettingsPage } from "@/features/settings/pages/ShippingSettingsPage";
import { TaxSettingsPage } from "@/features/settings/pages/TaxSettingsPage";
import { UsersSettingsPage } from "@/features/settings/pages/UsersSettingsPage";
import {
  WebhooksSettingsPage,
  WorkflowExecutionsPage,
} from "@/features/settings/pages/WebhooksAndWorkflowsPages";
import { AppShell } from "@/shared/components/layout/AppShell";

export function AdminRouter() {
  const pluginRoutes = useAdminRoutes();

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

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

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
