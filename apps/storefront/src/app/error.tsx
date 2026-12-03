"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button, Card } from "@zay/ui";

export default function StorefrontError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto max-w-lg px-6 py-20">
      <Card className="text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h1 className="mt-4 text-base font-semibold text-slate-900">
          Something went wrong
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          {error.message || "Unable to load this page right now."}
        </p>
        <div className="mt-5 flex justify-center">
          <Button variant="secondary" onClick={reset}>
            <RotateCcw className="h-3.5 w-3.5" />
            Try Again
          </Button>
        </div>
      </Card>
    </main>
  );
}
