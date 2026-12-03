import { Hono } from "hono";
import { definePlugin, type ZayPlugin } from "@zay/types";
import { z } from "zod";
import { type S3StorageOptions } from "./options.js";
import {
  S3StorageProvider,
  type S3StorageProviderDeps,
} from "./s3-storage.provider.js";

export * from "./options.js";
export * from "./s3-storage.provider.js";

export interface S3StoragePluginOptions extends S3StorageOptions {
  /** Automatically set `"s3"` (or `providerId`) as the default storage provider. Default: `true`. */
  setAsDefault?: boolean;
  /** Mount `/admin/storage-s3/presign` & `/admin/storage-s3/presign-download` routes. Default: `true`. */
  enablePresignRoutes?: boolean;
  /** Optional dependency injection for tests. */
  deps?: S3StorageProviderDeps;
}

const presignUploadSchema = z.object({
  filename: z.string().trim().min(1, "filename is required"),
  mimeType: z.string().trim().min(1, "mimeType is required"),
  folder: z.string().trim().optional(),
  expiresInSeconds: z.number().int().positive().max(3600).optional(),
});

const presignDownloadSchema = z.object({
  key: z.string().trim().min(1, "key is required"),
  expiresInSeconds: z.number().int().positive().max(604_800).optional(),
});

/**
 * Official `@zay/storage-s3` plugin factory.
 * Registers `S3StorageProvider` in Zay's `ProviderRegistry` and exposes
 * optional admin presigned URL endpoints for direct browser/mobile uploads.
 */
export function s3StoragePlugin(options: S3StoragePluginOptions): ZayPlugin<Hono> {
  S3StorageProvider.validateOptions(options);
  const provider = new S3StorageProvider(options, options.deps);

  return definePlugin<Hono>({
    name: "@zay/storage-s3",
    version: "0.1.0",
    description:
      "S3-compatible object storage provider (AWS S3, Cloudflare R2, MinIO, Spaces)",
    compatibility: { core: ">=0.4.0 <1.0.0" },
    capabilities: ["storage", "presign"],

    setup(ctx) {
      ctx.providers.register("storage", provider);
      if (options.setAsDefault ?? true) {
        ctx.providers.setDefault("storage", provider.id);
      }

      if (options.enablePresignRoutes ?? true) {
        const router = new Hono();

        router.post("/presign", async (c) => {
          const body = await c.req.json().catch(() => null);
          const parsed = presignUploadSchema.safeParse(body);
          if (!parsed.success) {
            return c.json(
              {
                error: "VALIDATION_ERROR",
                message: parsed.error.issues[0]?.message ?? "Invalid request body",
              },
              400,
            );
          }

          const result = await provider.getPresignedUploadUrl(parsed.data);
          return c.json(result, 201);
        });

        router.post("/presign-download", async (c) => {
          const body = await c.req.json().catch(() => null);
          const parsed = presignDownloadSchema.safeParse(body);
          if (!parsed.success) {
            return c.json(
              {
                error: "VALIDATION_ERROR",
                message: parsed.error.issues[0]?.message ?? "Invalid request body",
              },
              400,
            );
          }

          const url = await provider.getPresignedDownloadUrl(
            parsed.data.key,
            parsed.data.expiresInSeconds,
          );
          return c.json({ key: parsed.data.key, url });
        });

        ctx.mountAdminRouter("storage-s3", router);
      }
    },

    teardown() {
      provider.destroy();
    },
  });
}

export default s3StoragePlugin;
