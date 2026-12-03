import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import type { FulfillmentDTO } from "@zay/types";
import { Button, DialogModal, Field, Input } from "@zay/ui";

const shipSchema = z.object({
  trackingNumber: z.string().trim().max(120).optional(),
});

type ShipFormValues = z.infer<typeof shipSchema>;

export function ShipFulfillmentModal({
  fulfillment,
  onClose,
  isPending,
  onConfirm,
}: {
  fulfillment: FulfillmentDTO | null;
  onClose: () => void;
  isPending: boolean;
  onConfirm: (trackingNumber?: string) => Promise<void>;
}) {
  const form = useForm<ShipFormValues>({
    resolver: zodResolver(shipSchema),
    defaultValues: { trackingNumber: "" },
  });

  useEffect(() => {
    if (fulfillment) {
      form.reset({ trackingNumber: fulfillment.trackingNumber ?? "" });
    }
  }, [form, fulfillment]);

  async function handleSubmit(values: ShipFormValues) {
    await onConfirm(values.trackingNumber?.trim() || undefined);
    onClose();
  }

  return (
    <DialogModal
      open={Boolean(fulfillment)}
      onClose={onClose}
      ariaLabel="Mark Shipment as Shipped"
    >
      <div className="border-b border-slate-100 px-6 py-5">
        <h3 className="text-base font-semibold text-slate-900">
          Mark Shipment as Shipped
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Enter or update the carrier tracking number.
        </p>
      </div>

      <form
        id="ship-fulfillment-form"
        onSubmit={form.handleSubmit(handleSubmit)}
        className="px-6 py-5"
        noValidate
      >
        <Field
          label="Tracking Number"
          hint="Optional — leave blank to keep existing reference"
          error={form.formState.errors.trackingNumber?.message}
        >
          <Input
            {...form.register("trackingNumber")}
            placeholder="e.g. DHL-99887766"
          />
        </Field>
      </form>

      <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-4">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" form="ship-fulfillment-form" disabled={isPending}>
          {isPending ? "Saving..." : "Mark Shipped"}
        </Button>
      </div>
    </DialogModal>
  );
}
