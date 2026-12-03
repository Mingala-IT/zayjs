import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { Button, Card, Field, Input, useToast } from "@zay/ui";
import { getErrorMessage } from "@/shared/lib/format";
import { useAuth } from "../context/AuthProvider";
import {
  signInSchema,
  signUpSchema,
  type SignUpFormValues,
} from "../schemas/auth.schema";

export function LoginPage() {
  const navigate = useNavigate();
  const { signInEmail, signUpEmail, setRoleKey } = useAuth();
  const { toast } = useToast();
  const [mode, setMode] = useState<"signin" | "signup">("signin");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SignUpFormValues>({
    resolver: zodResolver(mode === "signin" ? signInSchema : signUpSchema),
    defaultValues: { name: "", email: "", password: "" },
  });

  async function onSubmit(values: SignUpFormValues) {
    try {
      if (mode === "signin") {
        await signInEmail(values.email, values.password);
        toast({ type: "success", title: "Signed in" });
      } else {
        await signUpEmail(values.name, values.email, values.password);
        toast({ type: "success", title: "Account created" });
      }
      navigate("/");
    } catch (err) {
      toast({
        type: "error",
        title: "Authentication failed",
        description: getErrorMessage(err, "Check credentials"),
      });
    }
  }

  function toggleMode() {
    setMode((prev) => (prev === "signin" ? "signup" : "signin"));
    reset();
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <Card className="w-full max-w-md space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-sm font-bold text-white">
            Z
          </div>
          <div>
            <h1 className="text-lg font-semibold text-slate-900">Zay Admin</h1>
            <p className="text-xs text-slate-500">
              {mode === "signin"
                ? "Sign in to your account"
                : "Create operator account"}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {mode === "signup" && (
            <Field label="Full Name" required error={errors.name?.message}>
              <Input {...register("name")} placeholder="Jane Doe" />
            </Field>
          )}
          <Field label="Email" required error={errors.email?.message}>
            <Input
              type="email"
              {...register("email")}
              placeholder="admin@zay.local"
            />
          </Field>
          <Field label="Password" required error={errors.password?.message}>
            <Input
              type="password"
              {...register("password")}
              placeholder="Minimum 8 characters"
            />
          </Field>
          <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting
              ? "Authenticating..."
              : mode === "signin"
                ? "Sign In"
                : "Create Account"}
          </Button>
        </form>

        <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-xs">
          <button
            type="button"
            onClick={toggleMode}
            className="cursor-pointer text-indigo-600 hover:underline"
          >
            {mode === "signin"
              ? "Need an account? Sign up"
              : "Have an account? Sign in"}
          </button>
          <button
            type="button"
            onClick={() => {
              setRoleKey("super_admin");
              navigate("/");
            }}
            className="cursor-pointer font-medium text-slate-600 hover:text-slate-900"
          >
            Continue as Dev Admin →
          </button>
        </div>
      </Card>
    </div>
  );
}
