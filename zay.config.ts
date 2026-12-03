import { loadEnv } from "@zay/config";
import { defineConfig } from "@zay/types";

const env = loadEnv();

export default defineConfig({
  server: {
    port: env.port,
    corsOrigins: env.corsOrigins,
  },
  database: {
    url: env.databaseUrl,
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
    localStorageDir: env.storageDir,
  },
  plugins: [
    // Register external npm plugins here:
    // myStripePlugin({ apiKey: process.env.STRIPE_API_KEY! }),
  ],
});
