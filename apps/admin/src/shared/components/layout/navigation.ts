import {
  Activity,
  Blocks,
  Boxes,
  Globe,
  KeyRound,
  LayoutDashboard,
  MapPin,
  Package,
  Percent,
  Shield,
  ShoppingBag,
  Store,
  Tag,
  Truck,
  Users,
  Webhook,
  type LucideIcon,
} from "lucide-react";
import type { PermissionString } from "@zay/types";

export interface NavItemConfig {
  to: string;
  label: string;
  icon: LucideIcon;
  permission?: PermissionString;
  children?: Array<{ to: string; label: string }>;
}

export const CORE_NAV_ITEMS: NavItemConfig[] = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  {
    to: "/orders",
    label: "Orders",
    icon: ShoppingBag,
    permission: "orders:read",
    children: [{ to: "/orders/drafts", label: "Draft Orders" }],
  },
  {
    to: "/products",
    label: "Products",
    icon: Package,
    permission: "products:read",
    children: [
      { to: "/products/collections", label: "Collections" },
      { to: "/products/categories", label: "Categories" },
    ],
  },
  {
    to: "/inventory",
    label: "Inventory",
    icon: Boxes,
    permission: "inventory:read",
    children: [{ to: "/inventory/reservations", label: "Reservations" }],
  },
  {
    to: "/customers",
    label: "Customers",
    icon: Users,
    permission: "customers:read",
    children: [{ to: "/customers/groups", label: "Customer Groups" }],
  },
  {
    to: "/promotions",
    label: "Promotions",
    icon: Tag,
    permission: "products:read",
    children: [{ to: "/promotions/campaigns", label: "Campaigns" }],
  },
  { to: "/price-lists", label: "Price Lists", icon: Percent, permission: "products:read" },
];

export const SETTINGS_NAV_ITEMS: NavItemConfig[] = [
  { to: "/settings/store", label: "Store", icon: Store, permission: "settings:read" },
  { to: "/settings/regions", label: "Regions", icon: Globe, permission: "settings:read" },
  { to: "/settings/taxes", label: "Taxes", icon: Percent, permission: "settings:read" },
  {
    to: "/settings/product-types",
    label: "Types & Tags",
    icon: Tag,
    permission: "products:read",
  },
  {
    to: "/settings/reasons",
    label: "Return & Refund Reasons",
    icon: Package,
    permission: "settings:read",
  },
  {
    to: "/settings/sales-channels",
    label: "Sales Channels",
    icon: ShoppingBag,
    permission: "products:read",
  },
  {
    to: "/settings/locations",
    label: "Stock Locations",
    icon: MapPin,
    permission: "inventory:read",
  },
  {
    to: "/settings/shipping",
    label: "Shipping Zones",
    icon: Truck,
    permission: "inventory:read",
  },
  { to: "/settings/users", label: "Team & Invites", icon: Users, permission: "settings:read" },
  { to: "/settings/roles", label: "Roles & RBAC", icon: Shield, permission: "settings:read" },
  { to: "/settings/api-keys", label: "API Keys", icon: KeyRound, permission: "settings:read" },
  { to: "/settings/webhooks", label: "Webhooks", icon: Webhook, permission: "settings:read" },
  { to: "/settings/workflows", label: "Workflows", icon: Activity, permission: "settings:read" },
  {
    to: "/settings/plugins",
    label: "Plugins & Kernel",
    icon: Blocks,
    permission: "settings:read",
  },
];

export const COMMAND_PALETTE_ITEMS = [
  { label: "Dashboard", path: "/", group: "Core" },
  { label: "Orders", path: "/orders", group: "Core" },
  { label: "Draft Orders", path: "/orders/drafts", group: "Core" },
  { label: "Products", path: "/products", group: "Catalog" },
  { label: "Collections", path: "/products/collections", group: "Catalog" },
  { label: "Categories", path: "/products/categories", group: "Catalog" },
  { label: "Inventory", path: "/inventory", group: "Inventory" },
  { label: "Reservations", path: "/inventory/reservations", group: "Inventory" },
  { label: "Customers", path: "/customers", group: "Customers" },
  { label: "Customer Groups", path: "/customers/groups", group: "Customers" },
  { label: "Promotions", path: "/promotions", group: "Marketing" },
  { label: "Campaigns", path: "/promotions/campaigns", group: "Marketing" },
  { label: "Price Lists", path: "/price-lists", group: "Marketing" },
  { label: "Settings: Store", path: "/settings/store", group: "Settings" },
  { label: "Settings: Regions & Currencies", path: "/settings/regions", group: "Settings" },
  { label: "Settings: Tax Regions & Rates", path: "/settings/taxes", group: "Settings" },
  { label: "Settings: Sales Channels", path: "/settings/sales-channels", group: "Settings" },
  { label: "Settings: Stock Locations", path: "/settings/locations", group: "Settings" },
  { label: "Settings: Shipping & Service Zones", path: "/settings/shipping", group: "Settings" },
  { label: "Settings: Team & Invites", path: "/settings/users", group: "Settings" },
  { label: "Settings: Roles & Permissions", path: "/settings/roles", group: "Settings" },
  { label: "Settings: API Keys", path: "/settings/api-keys", group: "Settings" },
  { label: "Settings: Webhooks & Outbox", path: "/settings/webhooks", group: "Settings" },
  { label: "Settings: Workflow Executions", path: "/settings/workflows", group: "Settings" },
  { label: "Settings: Plugins & Kernel", path: "/settings/plugins", group: "Settings" },
] as const;
