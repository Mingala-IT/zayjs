import { z } from "zod";

export const checkoutFormSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  address1: z.string().trim().min(1, "Street address is required"),
  city: z.string().trim().min(1, "City is required"),
  countryCode: z
    .string()
    .trim()
    .length(2, "Use a 2-letter ISO country code (e.g. mm, us)"),
});

export const promoCodeFormSchema = z.object({
  code: z.string().trim().min(2, "Enter a promo code"),
});

export type CheckoutFormValues = z.infer<typeof checkoutFormSchema>;
export type PromoCodeFormValues = z.infer<typeof promoCodeFormSchema>;
