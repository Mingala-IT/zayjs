import { Suspense } from "react";
import { Card, Skeleton } from "@zay/ui";
import { ResetPasswordForm } from "@/features/account/components/ResetPasswordForm";

export default function StorefrontResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-md px-4 py-10 sm:px-6 sm:py-16">
          <Card className="space-y-4 p-6">
            <Skeleton className="h-7 w-40" />
            <Skeleton className="h-10 w-full" />
          </Card>
        </main>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
