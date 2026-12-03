import { zodResolver } from "@hookform/resolvers/zod";
import { Sparkles } from "lucide-react";
import { useForm } from "react-hook-form";
import { useLocation, useNavigate } from "react-router-dom";
import { Button, Card, Field, Input, useToast, ZayLogo } from "@zay/ui";
import { getErrorMessage } from "@/shared/lib/format";
import { useAuth } from "../context/AuthProvider";
import {
  signInSchema,
  signUpSchema,
  type SignUpFormValues,
} from "../schemas/auth.schema";

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { hasAdmin, signInEmail, setupFirstAdmin } = useAuth();
  const { toast } = useToast();

  const isInitialSetup = !hasAdmin;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignUpFormValues>({
    resolver: zodResolver(isInitialSetup ? signUpSchema : signInSchema),
    defaultValues: { name: "", email: "", password: "" },
  });

  async function onSubmit(values: SignUpFormValues) {
    try {
      if (isInitialSetup) {
        await setupFirstAdmin(values.name, values.email, values.password);
        toast({ type: "success", title: "Super Admin account created" });
        navigate("/onboarding", { replace: true });
      } else {
        await signInEmail(values.email, values.password);
        toast({ type: "success", title: "Signed in" });
        const from =
          (location.state as { from?: string } | null)?.from ?? "/";
        navigate(from === "/login" ? "/" : from, { replace: true });
      }
    } catch (err) {
      toast({
        type: "error",
        title: isInitialSetup ? "Setup failed" : "Sign in failed",
        description: getErrorMessage(err, "Check your credentials"),
      });
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 sm:p-6">
      <Card className="w-full max-w-md space-y-6">
        <div className="flex items-center gap-3">
          <ZayLogo size={40} />
          <div className="min-w-0">
            <h1 className="text-lg font-semibold text-slate-900">Zay Commerce</h1>
            <p className="text-xs text-slate-500">
              {isInitialSetup
                ? "Create your Super Admin account to get started"
                : "Sign in to manage your store"}
            </p>
          </div>
        </div>

        {isInitialSetup && (
          <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
            <p>
              First-time setup: this account will be assigned the{" "}
              <span className="font-semibold text-slate-900">Super Admin</span> role,
              followed by store onboarding.
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {isInitialSetup && (
            <Field label="Full Name" required error={errors.name?.message}>
              <Input {...register("name")} placeholder="Jane Doe" autoComplete="name" />
            </Field>
          )}
          <Field label="Email" required error={errors.email?.message}>
            <Input
              type="email"
              {...register("email")}
              placeholder="admin@store.com"
              autoComplete="email"
            />
          </Field>
          <Field label="Password" required error={errors.password?.message}>
            <Input
              type="password"
              {...register("password")}
              placeholder="Minimum 8 characters"
              autoComplete={isInitialSetup ? "new-password" : "current-password"}
            />
          </Field>
          <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting
              ? isInitialSetup
                ? "Creating account..."
                : "Signing in..."
              : isInitialSetup
                ? "Create Super Admin & Continue"
                : "Sign In"}
          </Button>
        </form>

        {!isInitialSetup && (
          <p className="border-t border-slate-100 pt-4 text-center text-xs text-slate-400">
            Need access? Ask an admin to invite you in Settings → Users.
          </p>
        )}
      </Card>
    </div>
  );
}
