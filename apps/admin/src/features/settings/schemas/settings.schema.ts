import { z } from "zod";

export const storeFormSchema = z.object({
  name: z.string().trim().min(1, "Store name is required"),
  defaultCurrencyCode: z
    .string()
    .trim()
    .length(3, "Use a 3-letter ISO currency code"),
  supportedCurrencies: z.string().trim().min(3, "Provide at least one currency"),
  defaultRegionId: z.string(),
  defaultSalesChannelId: z.string(),
  defaultLocationId: z.string(),
});

export const regionFormSchema = z.object({
  name: z.string().trim().min(1, "Region name is required"),
  currencyCode: z.string().trim().length(3, "Use a 3-letter ISO currency code"),
  countriesCsv: z.string().trim(),
  taxInclusive: z.boolean(),
  automaticTaxes: z.boolean(),
});

export const salesChannelFormSchema = z.object({
  name: z.string().trim().min(1, "Channel name is required"),
  description: z.string().trim().optional(),
  isDefault: z.boolean(),
});

export const stockLocationFormSchema = z.object({
  name: z.string().trim().min(1, "Warehouse name is required"),
  address1: z.string().trim().optional(),
  city: z.string().trim().optional(),
  countryCode: z.string().trim(),
});

export const roleFormSchema = z.object({
  name: z.string().trim().min(1, "Role name is required"),
  description: z.string().trim(),
  permissions: z.array(z.string()),
});

export const apiKeyFormSchema = z.object({
  title: z.string().trim().min(1, "API key title is required"),
  type: z.enum(["publishable", "secret"]),
});

export type StoreFormValues = z.infer<typeof storeFormSchema>;
export type RegionFormValues = z.infer<typeof regionFormSchema>;
export type SalesChannelFormValues = z.infer<typeof salesChannelFormSchema>;
export type StockLocationFormValues = z.infer<typeof stockLocationFormSchema>;
export type RoleFormValues = z.infer<typeof roleFormSchema>;
export type ApiKeyFormValues = z.infer<typeof apiKeyFormSchema>;
