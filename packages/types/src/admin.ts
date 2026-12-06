import type { PermissionString } from "./rbac.js";

export type AdminZoneName =
  | "dashboard.before"
  | "dashboard.after"
  | "order.list.before"
  | "order.list.after"
  | "order.details.before"
  | "order.details.after"
  | "order.details.side.before"
  | "order.details.side.after"
  | "product.list.before"
  | "product.list.after"
  | "product.details.before"
  | "product.details.after"
  | "product.details.side.before"
  | "product.details.side.after"
  | "customer.list.before"
  | "customer.list.after"
  | "customer.details.before"
  | "customer.details.after"
  | "settings.details.before"
  | "settings.details.after"
  | (string & {});

export interface AdminWidgetProps<TContext = Record<string, unknown>> {
  zone: AdminZoneName;
  context?: TContext;
}

export interface AdminWidgetDefinition<TComponent = unknown> {
  id: string;
  zone: AdminZoneName;
  order?: number;
  requiredPermission?: PermissionString;
  component: TComponent;
}

export interface AdminRouteDefinition<TComponent = unknown> {
  id: string;
  path: string;
  label: string;
  icon?: string;
  requiredPermission?: PermissionString;
  component: TComponent;
}

export interface AdminExtension<TComponent = unknown> {
  pluginName?: string;
  moduleName?: string;
  widgets?: AdminWidgetDefinition<TComponent>[];
  routes?: AdminRouteDefinition<TComponent>[];
}
