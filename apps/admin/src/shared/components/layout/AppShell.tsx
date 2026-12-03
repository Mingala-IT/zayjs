import {
  ArrowLeft,
  Blocks,
  ChevronRight,
  LogOut,
  Search,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAdminRoutes, useCanPermission } from "@zay/admin-sdk";
import { cn, Select } from "@zay/ui";
import { ROLE_PRESETS, useAuth } from "@/features/auth/context/AuthProvider";
import { CommandPalette } from "@/shared/components/CommandPalette";
import { ErrorBoundary } from "@/shared/components/ErrorBoundary";
import { CORE_NAV_ITEMS, SETTINGS_NAV_ITEMS } from "./navigation";

const ROLE_OPTIONS = Object.entries(ROLE_PRESETS).map(([value, preset]) => ({
  value,
  label: preset.label,
}));

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, roleKey, setRoleKey, signOut } = useAuth();
  const [cmdOpen, setCmdOpen] = useState(false);

  const canOrders = useCanPermission("orders:read");
  const canProducts = useCanPermission("products:read");
  const canInventory = useCanPermission("inventory:read");
  const canCustomers = useCanPermission("customers:read");
  const canSettings = useCanPermission("settings:read");
  const pluginRoutes = useAdminRoutes();

  const isSettingsMode = location.pathname.startsWith("/settings");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const visibleNavItems = useMemo(() => {
    const allowed: Record<string, boolean> = {
      "orders:read": canOrders,
      "products:read": canProducts,
      "inventory:read": canInventory,
      "customers:read": canCustomers,
      "settings:read": canSettings,
    };
    const items = isSettingsMode ? SETTINGS_NAV_ITEMS : CORE_NAV_ITEMS;
    return items.filter((item) => !item.permission || allowed[item.permission]);
  }, [canCustomers, canInventory, canOrders, canProducts, canSettings, isSettingsMode]);

  const breadcrumbs = useMemo(
    () =>
      location.pathname
        .split("/")
        .filter(Boolean)
        .map((segment, idx, arr) => ({
          label: segment.replace(/-/g, " "),
          path: "/" + arr.slice(0, idx + 1).join("/"),
        })),
    [location.pathname],
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <aside className="flex w-64 shrink-0 flex-col justify-between bg-white px-3.5 py-5 shadow-xs">
        <div className="space-y-5">
          {isSettingsMode ? (
            <button
              type="button"
              onClick={() => navigate("/")}
              className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4" />
              Settings
            </button>
          ) : (
            <Link to="/" className="flex items-center gap-2.5 px-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-xs font-bold text-white">
                Z
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">Zay Commerce</p>
              </div>
            </Link>
          )}

          <nav className="space-y-0.5" aria-label={isSettingsMode ? "Settings" : "Primary"}>
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isBranchActive =
                item.to === "/"
                  ? location.pathname === "/"
                  : location.pathname === item.to ||
                    location.pathname.startsWith(`${item.to}/`);

              return (
                <div key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.to === "/"}
                    className={({ isActive }) =>
                      cn(
                        "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition",
                        isActive || (!item.children && isBranchActive)
                          ? "bg-slate-900 text-white"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </NavLink>

                  {item.children && isBranchActive && (
                    <div className="mt-0.5 ml-6 space-y-0.5 border-l border-slate-200 pl-3">
                      {item.children.map((child) => (
                        <NavLink
                          key={child.to}
                          to={child.to}
                          className={({ isActive }) =>
                            cn(
                              "block rounded-lg px-2.5 py-1.5 text-xs font-medium transition",
                              isActive
                                ? "bg-slate-100 text-slate-900"
                                : "text-slate-500 hover:bg-slate-50 hover:text-slate-900",
                            )
                          }
                        >
                          {child.label}
                        </NavLink>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {!isSettingsMode && pluginRoutes.length > 0 && (
              <div className="pt-4">
                <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Extensions
                </p>
                {pluginRoutes.map((route) => (
                  <NavLink
                    key={route.id}
                    to={route.path}
                    className={({ isActive }) =>
                      cn(
                        "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition",
                        isActive
                          ? "bg-slate-900 text-white"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                      )
                    }
                  >
                    <Blocks className="h-4 w-4" />
                    {route.label}
                  </NavLink>
                ))}
              </div>
            )}
          </nav>
        </div>

        <div className="space-y-2.5">
          {!isSettingsMode && canSettings && (
            <NavLink
              to="/settings/store"
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <Settings className="h-4 w-4" />
              Settings
            </NavLink>
          )}

          <div className="rounded-2xl bg-slate-50 p-3">
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-700">
              <span className="flex items-center gap-1.5 truncate">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                <span className="truncate">{user ? user.email : "RBAC Role"}</span>
              </span>
              {user ? (
                <button
                  type="button"
                  title="Sign out"
                  onClick={() => void signOut()}
                  className="cursor-pointer text-slate-400 hover:text-slate-700"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              ) : (
                <Link to="/login" className="shrink-0 text-indigo-600 hover:underline">
                  Sign in
                </Link>
              )}
            </div>
            <Select
              size="sm"
              ariaLabel="Preview RBAC role"
              value={roleKey}
              onValueChange={setRoleKey}
              options={ROLE_OPTIONS}
              className="bg-white"
            />
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200/70 bg-white/90 px-6 backdrop-blur">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Link to="/" className="hover:text-slate-900">
              Home
            </Link>
            {breadcrumbs.map((bc) => (
              <span key={bc.path} className="flex items-center gap-1.5">
                <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
                <Link to={bc.path} className="capitalize hover:text-slate-900">
                  {bc.label}
                </Link>
              </span>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            className="flex cursor-pointer items-center gap-2 rounded-xl bg-slate-100 px-3 py-1.5 text-xs text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-800"
          >
            <Search className="h-3.5 w-3.5" />
            <span>Quick Jump</span>
            <kbd className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
              ⌘K
            </kbd>
          </button>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-6 lg:p-8">
          <ErrorBoundary resetKey={location.pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}
