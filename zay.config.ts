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
    // Declarative resolve style (no static import required):
    // {
    //   resolve: "@zay/storage-s3",
    //   options: {
    //     bucket: process.env.S3_BUCKET!,
    //     region: process.env.S3_REGION!,
    //     fileUrl: process.env.S3_FILE_URL,
    //     endpoint: process.env.S3_ENDPOINT,
    //     accessKeyId: process.env.S3_ACCESS_KEY_ID,
    //     secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
    //   },
    // },
  ],
});
