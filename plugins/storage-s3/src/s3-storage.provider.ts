import { randomUUID } from "node:crypto";
import { basename } from "node:path";
import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
  type S3ClientConfig,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type {
  StorageProvider,
  StorageUploadInput,
  StorageUploadResult,
} from "@zay/types";
import {
  validateS3StorageOptions,
  type S3StorageOptions,
} from "./options.js";

export interface S3ClientLike {
  send(command: unknown): Promise<unknown>;
  destroy(): void;
}

export type S3PresignerFn = (
  client: S3ClientLike,
  command: unknown,
  options: { expiresIn: number },
) => Promise<string>;

export interface S3StorageProviderDeps {
  /** Optional custom S3Client instance (useful for testing or shared AWS SDK clients). */
  client?: S3ClientLike;
  /** Optional custom presigner function (defaults to `@aws-sdk/s3-request-presigner`). */
  presigner?: S3PresignerFn;
}

export interface PresignedUploadInput {
  filename: string;
  mimeType: string;
  folder?: string;
  expiresInSeconds?: number;
}

export interface PresignedUploadResult {
  key: string;
  uploadUrl: string;
  url: string;
  expiresIn: number;
}

function sanitizeSegment(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9/_-]/g, "").replace(/^\/+|\/+$/g, "");
}

function assertSafeKey(key: string): string {
  const trimmed = key.trim().replace(/^\/+/, "");
  if (!trimmed || trimmed.includes("..") || trimmed.includes("\\")) {
    throw new Error(`[@zay/storage-s3] Invalid storage key: "${key}"`);
  }
  return trimmed;
}

/**
 * S3-compatible `StorageProvider` supporting AWS S3,
 * Cloudflare R2, MinIO, and DigitalOcean Spaces.
 */
export class S3StorageProvider implements StorageProvider {
  readonly id: string;
  private readonly options: S3StorageOptions;
  private readonly client: S3ClientLike;
  private readonly presigner: S3PresignerFn;
  private readonly ownsClient: boolean;

  static validateOptions(options: S3StorageOptions): void {
    validateS3StorageOptions(options);
  }

  constructor(options: S3StorageOptions, deps: S3StorageProviderDeps = {}) {
    validateS3StorageOptions(options);
    this.options = options;
    this.id = options.providerId ?? "s3";

    if (deps.client) {
      this.client = deps.client;
      this.ownsClient = false;
    } else {
      const authMethod =
        options.authenticationMethod ??
        (options.accessKeyId || options.secretAccessKey ? "access-key" : "s3-iam-role");

      const clientConfig: S3ClientConfig = {
        region: options.region,
        ...(options.endpoint ? { endpoint: options.endpoint } : {}),
        ...(authMethod === "access-key" &&
        options.accessKeyId &&
        options.secretAccessKey
          ? {
              credentials: {
                accessKeyId: options.accessKeyId,
                secretAccessKey: options.secretAccessKey,
              },
            }
          : {}),
        ...(options.additionalClientConfig ?? {}),
      };
      this.client = new S3Client(clientConfig);
      this.ownsClient = true;
    }

    this.presigner =
      deps.presigner ??
      ((client, command, opts) =>
        getSignedUrl(
          client as unknown as S3Client,
          command as PutObjectCommand | GetObjectCommand,
          opts,
        ));
  }

  private buildObjectKey(filename: string, folder?: string): string {
    const safeName = basename(filename).replace(/[^a-zA-Z0-9._-]/g, "_") || "file";
    const uniqueName = `${Date.now()}-${randomUUID().slice(0, 8)}_${safeName}`;

    const parts: string[] = [];
    if (this.options.prefix) {
      const cleanPrefix = sanitizeSegment(this.options.prefix);
      if (cleanPrefix) parts.push(cleanPrefix);
    }
    if (folder) {
      const cleanFolder = sanitizeSegment(folder);
      if (cleanFolder) parts.push(cleanFolder);
    }
    parts.push(uniqueName);
    return parts.join("/");
  }

  private buildPublicUrl(key: string): string {
    const cleanKey = assertSafeKey(key);
    const encodedKey = cleanKey
      .split("/")
      .map((segment) => encodeURIComponent(segment))
      .join("/");

    if (this.options.fileUrl) {
      return `${this.options.fileUrl.replace(/\/+$/, "")}/${encodedKey}`;
    }

    if (this.options.endpoint) {
      const base = this.options.endpoint.replace(/\/+$/, "");
      return `${base}/${encodeURIComponent(this.options.bucket)}/${encodedKey}`;
    }

    return `https://${this.options.bucket}.s3.${this.options.region}.amazonaws.com/${encodedKey}`;
  }

  async upload(input: StorageUploadInput): Promise<StorageUploadResult> {
    const key = this.buildObjectKey(input.filename, input.folder);

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.options.bucket,
        Key: key,
        Body: input.content,
        ContentType: input.mimeType,
        ContentLength: input.content.byteLength,
        CacheControl:
          this.options.cacheControl ?? "public, max-age=31536000, immutable",
        ...(this.options.acl ? { ACL: this.options.acl } : {}),
      }),
    );

    const url = await this.getUrl(key);
    return {
      key,
      url,
      size: input.content.byteLength,
      mimeType: input.mimeType,
    };
  }

  async delete(key: string): Promise<void> {
    const cleanKey = assertSafeKey(key);
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.options.bucket,
        Key: cleanKey,
      }),
    );
  }

  async deleteMany(keys: string[]): Promise<void> {
    if (keys.length === 0) return;
    const objects = keys.map((k) => ({ Key: assertSafeKey(k) }));
    await this.client.send(
      new DeleteObjectsCommand({
        Bucket: this.options.bucket,
        Delete: { Objects: objects, Quiet: true },
      }),
    );
  }

  async getUrl(key: string): Promise<string> {
    const cleanKey = assertSafeKey(key);
    if (this.options.privateBucket) {
      return this.getPresignedDownloadUrl(cleanKey);
    }
    return this.buildPublicUrl(cleanKey);
  }

  async getPresignedDownloadUrl(
    key: string,
    expiresInSeconds = this.options.downloadFileDuration ?? 3600,
  ): Promise<string> {
    const cleanKey = assertSafeKey(key);
    return this.presigner(
      this.client,
      new GetObjectCommand({
        Bucket: this.options.bucket,
        Key: cleanKey,
      }),
      { expiresIn: expiresInSeconds },
    );
  }

  async getPresignedUploadUrl(
    input: PresignedUploadInput,
  ): Promise<PresignedUploadResult> {
    const key = this.buildObjectKey(input.filename, input.folder);
    const expiresIn = input.expiresInSeconds ?? 900;

    const uploadUrl = await this.presigner(
      this.client,
      new PutObjectCommand({
        Bucket: this.options.bucket,
        Key: key,
        ContentType: input.mimeType,
        CacheControl:
          this.options.cacheControl ?? "public, max-age=31536000, immutable",
        ...(this.options.acl ? { ACL: this.options.acl } : {}),
      }),
      { expiresIn },
    );

    return {
      key,
      uploadUrl,
      url: this.buildPublicUrl(key),
      expiresIn,
    };
  }

  destroy(): void {
    if (this.ownsClient) {
      this.client.destroy();
    }
  }
}
