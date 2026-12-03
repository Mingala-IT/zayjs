import { z } from "zod";

export const refundOrderFormSchema = z.object({
  amount: z.coerce.number().int().positive("Refund amount must be greater than 0"),
  reason: z.string().trim().optional(),
});

export type RefundOrderFormValues = z.infer<typeof refundOrderFormSchema>;
