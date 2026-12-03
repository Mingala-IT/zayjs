import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import type { OrderDTO } from "@zay/types";
import { formatOrderNumber } from "@zay/utils";
import { Button, Drawer, Field, Input } from "@zay/ui";
import {
  refundOrderFormSchema,
  type RefundOrderFormValues,
} from "../schemas/order.schema";

export function RefundDrawer({
  open,
  onClose,
  order,
  isPending,
  onSubmitRefund,
}: {
  open: boolean;
  onClose: () => void;
  order: OrderDTO;
  isPending: boolean;
  onSubmitRefund: (values: { amount: number; reason: string }) => Promise<void>;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<RefundOrderFormValues>({
    resolver: zodResolver(refundOrderFormSchema),
    defaultValues: { amount: 0, reason: "" },
  });

  useEffect(() => {
    if (open) reset({ amount: 0, reason: "" });
  }, [open, reset]);

  async function onSubmit(values: RefundOrderFormValues) {
    await onSubmitRefund({
      amount: values.amount,
      reason: values.reason?.trim() || "Admin refund",
    });
    onClose();
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Issue Refund"
      description={`Order ${formatOrderNumber(order.displayId)} · Amount in ${order.currencyCode.toUpperCase()}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="refund-order-form"
            disabled={isPending}
          >
            {isPending ? "Refunding..." : "Confirm Refund"}
          </Button>
        </>
      }
    >
      <form
        id="refund-order-form"
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-4"
        noValidate
      >
        <Field
          label={`Amount (${order.currencyCode.toUpperCase()} minor units)`}
          required
          error={errors.amount?.message}
        >
          <Input
            type="number"
            min={1}
            {...register("amount")}
            placeholder="e.g. 500"
          />
        </Field>
        <Field label="Reason" error={errors.reason?.message}>
          <Input
            {...register("reason")}
            placeholder="e.g. Partial item return"
          />
        </Field>
      </form>
    </Drawer>
  );
}
