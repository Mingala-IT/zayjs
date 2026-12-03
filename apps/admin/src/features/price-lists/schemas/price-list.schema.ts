import { z } from "zod";

export const createPriceListFormSchema = z.object({
  title: z.string().trim().min(1, "Price list title is required"),
  description: z.string().trim().optional(),
  type: z.enum(["sale", "override"]),
  status: z.enum(["active", "draft"]),
  startsAt: z.string().optional(),
  endsAt: z.string().optional(),
});

export const addPriceOverrideFormSchema = z.object({
  priceSetId: z.string().min(1, "Select a variant price set"),
  currencyCode: z.string().trim().length(3, "Use 3-letter currency code"),
  amount: z.coerce.number().int().min(0, "Must be 0 or more"),
});

export type CreatePriceListFormValues = z.infer<typeof createPriceListFormSchema>;
export type AddPriceOverrideFormValues = z.infer<typeof addPriceOverrideFormSchema>;
