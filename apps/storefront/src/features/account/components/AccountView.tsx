"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, LogOut, Package, User } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { formatOrderNumber } from "@zay/utils";
import {
  Button,
  Card,
  DialogModal,
  EmptyState,
  Field,
  Input,
  Skeleton,
  StatusBadge,
  useToast,
} from "@zay/ui";
import { formatStorePrice, getStoreErrorMessage } from "@/shared/lib/format";
import { accountApi } from "../api/account.api";

const authSchema = z.object({
  name: z.string().trim().optional(),
  email: z.string().trim().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

type AuthFormValues = z.infer<typeof authSchema>;

export function AccountView() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);

  const sessionQuery = useQuery({
    queryKey: ["storefront", "session"],
    queryFn: accountApi.getSession,
  });

  const user = sessionQuery.data ?? null;

  const ordersQuery = useQuery({
    queryKey: ["storefront", "orders", user?.id],
    queryFn: accountApi.listMyOrders,
    enabled: Boolean(user),
  });

  const form = useForm<AuthFormValues>({
    resolver: zodResolver(authSchema),
    defaultValues: { name: "", email: "", password: "" },
  });

  const authMutation = useMutation({
    mutationFn: async (vals: AuthFormValues) => {
      if (mode === "signup") {
        return accountApi.signUp({
          name: vals.name?.trim() || vals.email.split("@")[0] || "Customer",
          email: vals.email,
          password: vals.password,
        });
      }
      return accountApi.signIn({ email: vals.email, password: vals.password });
    },
    onSuccess: () => {
      toast({
        type: "success",
        title: mode === "signup" ? "Account created" : "Signed in",
      });
      void queryClient.invalidateQueries({ queryKey: ["storefront", "session"] });
      void queryClient.invalidateQueries({ queryKey: ["storefront", "orders"] });
    },
    onError: (err) =>
      toast({
        type: "error",
        title: mode === "signup" ? "Sign up failed" : "Sign in failed",
        description: getStoreErrorMessage(err),
      }),
  });

  const signOutMutation = useMutation({
    mutationFn: accountApi.signOut,
    onSuccess: () => {
      setSignOutConfirmOpen(false);
      toast({ type: "info", title: "Signed out" });
      void queryClient.invalidateQueries({ queryKey: ["storefront", "session"] });
      void queryClient.removeQueries({ queryKey: ["storefront", "orders"] });
    },
  });

  if (sessionQuery.isLoading) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
        <Card className="space-y-4">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-24 w-full" />
        </Card>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="mx-auto max-w-md px-4 py-10 sm:px-6 sm:py-16">
        <Card className="space-y-6 p-5 sm:p-8">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-neutral-950">
              {mode === "signin" ? "Sign in" : "Create account"}
            </h1>
            <p className="text-xs text-neutral-500">
              {mode === "signin"
                ? "View your order history and shipment tracking."
                : "Register to track orders and manage saved details."}
            </p>
          </div>

          <form
            onSubmit={form.handleSubmit((vals) => authMutation.mutate(vals))}
            className="space-y-4"
            noValidate
          >
            {mode === "signup" && (
              <Field label="Full name" error={form.formState.errors.name?.message}>
                <Input {...form.register("name")} placeholder="Your name" />
              </Field>
            )}
            <Field
              label="Email"
              required
              error={form.formState.errors.email?.message}
            >
              <Input
                type="email"
                {...form.register("email")}
                placeholder="you@example.com"
              />
            </Field>
            <Field
              label="Password"
              required
              error={form.formState.errors.password?.message}
            >
              <Input
                type="password"
                {...form.register("password")}
                placeholder="Minimum 8 characters"
              />
            </Field>

            <Button
              type="submit"
              size="lg"
              disabled={authMutation.isPending}
              className="w-full"
            >
              {authMutation.isPending
                ? "Please wait..."
                : mode === "signin"
                  ? "Sign in"
                  : "Create account"}
            </Button>
          </form>

          <div className="border-t border-neutral-100 pt-4 text-center text-xs text-neutral-500">
            {mode === "signin" ? (
              <>
                New here?{" "}
                <button
                  type="button"
                  onClick={() => setMode("signup")}
                  className="cursor-pointer font-medium text-neutral-950 hover:underline"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => setMode("signin")}
                  className="cursor-pointer font-medium text-neutral-950 hover:underline"
                >
                  Sign in
                </button>
              </>
            )}
          </div>
        </Card>
      </main>
    );
  }

  const orders = ordersQuery.data?.orders ?? [];

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:space-y-8 sm:px-6 sm:py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200/70 pb-6">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-950 text-white">
            <User className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-neutral-950">
              {user.name || "My Account"}
            </h1>
            <p className="text-xs text-neutral-500">{user.email}</p>
          </div>
        </div>

        <Button
          size="sm"
          variant="secondary"
          disabled={signOutMutation.isPending}
          onClick={() => setSignOutConfirmOpen(true)}
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </Button>
      </div>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-neutral-950">Order history</h2>
          <span className="text-xs text-neutral-500">{orders.length} order(s)</span>
        </div>

        {ordersQuery.isLoading ? (
          <Card className="space-y-3">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </Card>
        ) : orders.length === 0 ? (
          <Card>
            <EmptyState
              title="No orders yet"
              description="Orders placed with your account email appear here."
              action={
                <Link href="/#catalog">
                  <Button>Browse catalog</Button>
                </Link>
              }
            />
          </Card>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => (
              <Card
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5"
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-neutral-700">
                    <Package className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-neutral-950">
                        Order {formatOrderNumber(order.displayId)}
                      </p>
                      <StatusBadge status={order.paymentStatus} />
                      <StatusBadge status={order.fulfillmentStatus} />
                    </div>
                    <p className="mt-0.5 text-xs text-neutral-500">
                      {order.items.length} item(s) ·{" "}
                      {new Date(order.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <span className="text-sm font-semibold tabular-nums text-neutral-950">
                    {formatStorePrice(order.total, order.currencyCode)}
                  </span>
                  <Link href={`/orders/${order.id}`}>
                    <Button size="sm" variant="secondary">
                      Details
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <DialogModal
        open={signOutConfirmOpen}
        onClose={() => !signOutMutation.isPending && setSignOutConfirmOpen(false)}
        ariaLabel="Confirm sign out"
        className="max-w-sm"
      >
        <div className="space-y-4 p-5 sm:p-6">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-neutral-950">
              Sign out of your account?
            </h2>
            <p className="text-xs text-neutral-500">
              You can sign back in anytime to view your orders and shipment updates.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={signOutMutation.isPending}
              onClick={() => setSignOutConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              variant="danger"
              disabled={signOutMutation.isPending}
              onClick={() => signOutMutation.mutate()}
            >
              {signOutMutation.isPending ? "Signing out..." : "Sign out"}
            </Button>
          </div>
        </div>
      </DialogModal>
    </main>
  );
}
