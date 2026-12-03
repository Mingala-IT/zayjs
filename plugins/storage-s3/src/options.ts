import type { ObjectCannedACL, S3ClientConfig } from "@aws-sdk/client-s3";
import { z } from "zod";

export type S3AuthenticationMethod = "access-key" | "s3-iam-role";

export interface S3StorageOptions {
  /** S3 bucket name (required). */
  bucket: string;
  /** AWS region (e.g. `"us-east-1"`) or `"auto"` for Cloudflare R2 (required). */
  region: string;
  /** Public CDN / bucket base URL (e.g. `"https://cdn.example.com"`). */
  fileUrl?: string;
  /** Custom S3-compatible endpoint (Cloudflare R2, MinIO, DigitalOcean Spaces). */
  endpoint?: string;
  /**
   * Authentication method:
   * - `"access-key"`: Uses `accessKeyId` + `secretAccessKey`.
   * - `"s3-iam-role"`: Uses the host IAM role / AWS default credential provider chain.
   */
  authenticationMethod?: S3AuthenticationMethod;
  accessKeyId?: string;
  secretAccessKey?: string;
  /** Optional object key prefix (e.g. `"uploads/"` or `"media"`). */
  prefix?: string;
  /** Default Cache-Control header on uploaded objects. */
  cacheControl?: string;
  /** Presigned download URL lifetime in seconds (default: `3600`). */
  downloadFileDuration?: number;
  /** When `true`, `getUrl(key)` returns a presigned GET URL instead of a public URL. */
  privateBucket?: boolean;
  /** Optional canned ACL applied to uploaded objects (omit for R2 / Bucket Owner Enforced). */
  acl?: ObjectCannedACL;
  /** Extra AWS SDK `S3ClientConfig` overrides (e.g. `{ forcePathStyle: true }` for MinIO). */
  additionalClientConfig?: Partial<S3ClientConfig>;
  /** Provider ID registered in Zay's ProviderRegistry (default: `"s3"`). */
  providerId?: string;
}

export const s3StorageOptionsSchema = z
  .object({
    bucket: z.string().trim().min(1, "S3 `bucket` is required"),
    region: z.string().trim().min(1, "S3 `region` is required"),
    fileUrl: z.string().trim().url("S3 `fileUrl` must be a valid URL").optional(),
    endpoint: z.string().trim().url("S3 `endpoint` must be a valid URL").optional(),
    authenticationMethod: z.enum(["access-key", "s3-iam-role"]).optional(),
    accessKeyId: z.string().trim().optional(),
    secretAccessKey: z.string().trim().optional(),
    prefix: z.string().trim().optional(),
    cacheControl: z.string().trim().optional(),
    downloadFileDuration: z.number().int().positive().max(604_800).optional(),
    privateBucket: z.boolean().optional(),
    acl: z.string().optional(),
    providerId: z.string().trim().min(1).optional(),
  })
  .superRefine((val, ctx) => {
    const authMethod =
      val.authenticationMethod ??
      (val.accessKeyId || val.secretAccessKey ? "access-key" : "s3-iam-role");

    if (authMethod === "access-key") {
      if (!val.accessKeyId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["accessKeyId"],
          message:
            'S3 `accessKeyId` is required when `authenticationMethod` is "access-key"',
        });
      }
      if (!val.secretAccessKey) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["secretAccessKey"],
          message:
            'S3 `secretAccessKey` is required when `authenticationMethod` is "access-key"',
        });
      }
    }
  });

export function validateS3StorageOptions(options: S3StorageOptions): S3StorageOptions {
  const parsed = s3StorageOptionsSchema.safeParse(options);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "options"}: ${issue.message}`)
      .join("; ");
    throw new Error(`[@zay/storage-s3] Invalid configuration: ${details}`);
  }
  return options;
}
