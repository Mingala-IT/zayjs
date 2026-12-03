import { z } from "zod";

export const promotionFormSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Promo code must be at least 2 characters")
    .transform((v) => v.toUpperCase()),
  valueType: z.enum(["percentage", "fixed"]),
  value: z.coerce.number().int().positive("Discount value must be greater than 0"),
  currencyCode: z.string().trim(),
  status: z.enum(["active", "draft", "inactive"]),
  usageLimit: z.string().trim(),
});

export type PromotionFormValues = z.infer<typeof promotionFormSchema>;
