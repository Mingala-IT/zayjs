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
  // Custom business modules built with @zay/module-sdk (private local or public packages):
  modules: [
    // {
    //   resolve: "./src/modules/restaurant",
    //   options: {
    //     defaultTurnMinutes: 90,
    //     maxPartySize: 12,
    //   },
    // },
  ],
  // Official infrastructure plugins maintained by ZayCore:
  plugins: [
    // Enable Redis + BullMQ automatically when REDIS_URL is configured
    ...(env.redisUrl
      ? [
          {
            resolve: "@zay/queue-bullmq",
            options: {
              redisUrl: env.redisUrl,
            },
          },
        ]
      : []),
  ],
});
