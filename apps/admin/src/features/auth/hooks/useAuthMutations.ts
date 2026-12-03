import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useToast } from "@zay/ui";
import { getErrorMessage } from "@/shared/lib/format";
import { authApi } from "../api/auth.api";
import { useAuth } from "../context/AuthProvider";
import type {
  ForgotPasswordFormValues,
  ResetPasswordFormValues,
  SignUpFormValues,
} from "../schemas/auth.schema";

/** Sign-in (or first Super Admin setup) submit handler with toasts + redirect. */
export function useLoginSubmit(isInitialSetup: boolean) {
  const navigate = useNavigate();
  const location = useLocation();
  const { signInEmail, setupFirstAdmin } = useAuth();
  const { toast } = useToast();

  return async function onSubmit(values: SignUpFormValues) {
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
  };
}

/** Request a password reset link; exposes the submitted email for the success state. */
export function useForgotPassword() {
  const { toast } = useToast();
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  async function onSubmit(values: ForgotPasswordFormValues) {
    try {
      const redirectTo = `${window.location.origin}/reset-password`;
      await authApi.requestPasswordReset(values.email, redirectTo);
      setSubmittedEmail(values.email);
    } catch (err) {
      toast({
        type: "error",
        title: "Request failed",
        description: getErrorMessage(err),
      });
    }
  }

  return { submittedEmail, onSubmit };
}

/** Reset the password using the emailed token, then redirect to login. */
export function useResetPassword(token: string) {
  const navigate = useNavigate();
  const { toast } = useToast();

  return async function onSubmit(values: ResetPasswordFormValues) {
    try {
      await authApi.resetPassword(token, values.password);
      toast({ type: "success", title: "Password updated. Sign in with your new password." });
      navigate("/login", { replace: true });
    } catch (err) {
      toast({
        type: "error",
        title: "Reset failed",
        description: getErrorMessage(err),
      });
    }
  };
}
