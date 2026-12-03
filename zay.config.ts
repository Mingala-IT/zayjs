import { defineConfig } from "@zay/types";

export default defineConfig({
  server: {
    port: Number(process.env.PORT ?? 9000),
    corsOrigins: [
      "http://localhost:5173",
      "http://localhost:3000",
    ],
  },
  database: {
    url: process.env.DATABASE_URL ?? "postgres://postgres:password@localhost:5432/zay_dev",
  },
  providers: {
    payment: "manual",
    fulfillment: "flat-rate",
    tax: "flat-rate-tax",
    storage: "local-disk",
    notification: "console",
  },
  providerOptions: {
    flatRateShippingAmount: 500,
    flatRateTaxRate: 0.05,
    localStorageDir: process.env.ZAY_STORAGE_DIR ?? "./uploads",
  },
  plugins: [
    // Register external npm plugins here:
    // myStripePlugin({ apiKey: process.env.STRIPE_API_KEY! }),
  ],
});
