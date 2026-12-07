import {
  Component,
  createContext,
  useContext,
  useMemo,
  type ComponentType,
  type ErrorInfo,
  type ReactNode,
} from "react";
import type {
  AdminExtension,
  AdminRouteDefinition,
  AdminWidgetDefinition,
  AdminWidgetProps,
  AdminZoneName,
  PermissionString,
} from "@zay/types";
import { hasPermissionMatch, useRbac } from "./rbac.js";

export type ReactAdminWidget = AdminWidgetDefinition<ComponentType<AdminWidgetProps>>;
export type ReactAdminRoute = AdminRouteDefinition<ComponentType>;
export type ReactAdminExtension = AdminExtension<ComponentType<AdminWidgetProps>> & {
  routes?: ReactAdminRoute[];
};

export function defineAdminExtension(
  extension: ReactAdminExtension,
): ReactAdminExtension {
  return extension;
}

export function collectZoneWidgets(
  extensions: readonly ReactAdminExtension[],
  zone: AdminZoneName,
  grantedPermissions?: readonly PermissionString[],
): ReactAdminWidget[] {
  const widgets: ReactAdminWidget[] = [];
  for (const ext of extensions) {
    for (const widget of ext.widgets ?? []) {
      if (widget.zone !== zone) continue;
      if (
        grantedPermissions &&
        widget.requiredPermission &&
        !hasPermissionMatch(grantedPermissions, widget.requiredPermission)
      ) {
        continue;
      }
      widgets.push(widget);
    }
  }
  return widgets.sort((a, b) => (a.order ?? 100) - (b.order ?? 100));
}

export function collectAdminRoutes(
  extensions: readonly ReactAdminExtension[],
  grantedPermissions?: readonly PermissionString[],
): ReactAdminRoute[] {
  const routes: ReactAdminRoute[] = [];
  for (const ext of extensions) {
    for (const route of ext.routes ?? []) {
      if (
        grantedPermissions &&
        route.requiredPermission &&
        !hasPermissionMatch(grantedPermissions, route.requiredPermission)
      ) {
        continue;
      }
      routes.push(route);
    }
  }
  return routes;
}

interface PluginRegistryContextValue {
  extensions: ReactAdminExtension[];
}

const PluginRegistryContext = createContext<PluginRegistryContextValue>({
  extensions: [],
});

export interface PluginRegistryProviderProps {
  extensions: ReactAdminExtension[];
  children?: ReactNode;
}

export function PluginRegistryProvider({
  extensions,
  children,
}: PluginRegistryProviderProps) {
  const value = useMemo(() => ({ extensions }), [extensions]);
  return (
    <PluginRegistryContext.Provider value={value}>
      {children}
    </PluginRegistryContext.Provider>
  );
}

export function useAdminRoutes(): ReactAdminRoute[] {
  const { extensions } = useContext(PluginRegistryContext);
  const { permissions } = useRbac();
  return useMemo(
    () => collectAdminRoutes(extensions, permissions),
    [extensions, permissions],
  );
}

class WidgetBoundary extends Component<
  { widgetId: string; children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { widgetId: string; children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[zay:admin-sdk] Widget "${this.props.widgetId}" crashed:`, error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          style={{
            padding: "0.75rem 1rem",
            borderRadius: "0.5rem",
            background: "#fef2f2",
            color: "#991b1b",
            fontSize: "0.875rem",
          }}
        >
          Plugin widget &ldquo;{this.props.widgetId}&rdquo; failed to render.
        </div>
      );
    }
    return this.props.children;
  }
}

export interface PluginSlotProps {
  name: AdminZoneName;
  context?: Record<string, unknown>;
  className?: string;
}

export function PluginSlot({ name, context, className }: PluginSlotProps) {
  const { extensions } = useContext(PluginRegistryContext);
  const { permissions } = useRbac();

  const widgets = useMemo(
    () => collectZoneWidgets(extensions, name, permissions),
    [extensions, name, permissions],
  );

  if (widgets.length === 0) return null;

  return (
    <div data-zay-slot={name} className={className}>
      {widgets.map((widget) => {
        const WidgetComponent = widget.component;
        return (
          <WidgetBoundary key={widget.id} widgetId={widget.id}>
            <WidgetComponent zone={name} context={context} />
          </WidgetBoundary>
        );
      })}
    </div>
  );
}

export type ReactModuleAdminExtension = ReactAdminExtension;
export const defineModuleAdminExtension = defineAdminExtension;
export const ModuleRegistryProvider = PluginRegistryProvider;
export const ModuleSlot = PluginSlot;
