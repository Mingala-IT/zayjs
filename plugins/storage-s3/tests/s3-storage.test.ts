import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { describe, expect, it, vi } from "vitest";
import { createTestZayKernel } from "../../../packages/core/tests/helpers/test-db.js";
import {
  s3StoragePlugin,
  S3StorageProvider,
  type S3ClientLike,
  type S3PresignerFn,
} from "../src/index.js";

function createFakeS3Client() {
  const sent: unknown[] = [];
  const destroy = vi.fn();
  const client: S3ClientLike = {
    async send(command) {
      sent.push(command);
      return {};
    },
    destroy,
  };
  return { client, sent, destroy };
}

describe("@zay/storage-s3", () => {
  it("validates S3 storage options strictly (access-key vs s3-iam-role)", () => {
    expect(() =>
      S3StorageProvider.validateOptions({ bucket: "", region: "us-east-1" }),
    ).toThrow(/bucket/i);

    expect(() =>
      S3StorageProvider.validateOptions({
        bucket: "my-bucket",
        region: "us-east-1",
        authenticationMethod: "access-key",
        accessKeyId: "AKIA_ONLY",
      }),
    ).toThrow(/secretAccessKey/i);

    // IAM role mode does not require static keys
    expect(() =>
      S3StorageProvider.validateOptions({
        bucket: "my-bucket",
        region: "us-east-1",
        authenticationMethod: "s3-iam-role",
      }),
    ).not.toThrow();
  });

  it("uploads, deletes, batch-deletes, and builds CDN / AWS / MinIO URLs", async () => {
    const fake = createFakeS3Client();
    const provider = new S3StorageProvider(
      {
        bucket: "zay-media",
        region: "auto",
        endpoint: "https://account.r2.cloudflarestorage.com",
        fileUrl: "https://cdn.example.com/",
        prefix: "store/",
        accessKeyId: "key",
        secretAccessKey: "secret",
      },
      { client: fake.client },
    );

    const uploaded = await provider.upload({
      filename: "hero banner (1).png",
      mimeType: "image/png",
      content: new Uint8Array([1, 2, 3, 4]),
      folder: "products",
    });

    expect(uploaded.key).toMatch(/^store\/products\/\d+-[a-f0-9]+_hero_banner__1_\.png$/);
    expect(uploaded.url).toBe(`https://cdn.example.com/${uploaded.key}`);
    expect(uploaded.size).toBe(4);
    expect(uploaded.mimeType).toBe("image/png");
    expect(fake.sent[0]).toBeInstanceOf(PutObjectCommand);

    await provider.delete(uploaded.key);
    expect(fake.sent[1]).toBeInstanceOf(DeleteObjectCommand);

    await provider.deleteMany([uploaded.key, "store/products/other.png"]);
    expect(fake.sent[2]).toBeInstanceOf(DeleteObjectsCommand);

    // Path traversal guard
    await expect(provider.delete("../etc/passwd")).rejects.toThrow(/Invalid storage key/);

    // MinIO / custom endpoint URL fallback when fileUrl is omitted
    const minioProvider = new S3StorageProvider(
      {
        bucket: "local-bucket",
        region: "us-east-1",
        endpoint: "http://localhost:9002",
        authenticationMethod: "s3-iam-role",
        additionalClientConfig: { forcePathStyle: true },
      },
      { client: fake.client },
    );
    expect(await minioProvider.getUrl("products/pic.jpg")).toBe(
      "http://localhost:9002/local-bucket/products/pic.jpg",
    );

    // Standard AWS virtual-hosted URL fallback
    const awsProvider = new S3StorageProvider(
      {
        bucket: "shop-assets",
        region: "ap-southeast-1",
        authenticationMethod: "s3-iam-role",
      },
      { client: fake.client },
    );
    expect(await awsProvider.getUrl("products/pic.jpg")).toBe(
      "https://shop-assets.s3.ap-southeast-1.amazonaws.com/products/pic.jpg",
    );
  });

  it("generates presigned upload & download URLs and supports privateBucket", async () => {
    const fake = createFakeS3Client();
    const presignCalls: Array<{ cmd: unknown; expiresIn: number }> = [];
    const presigner: S3PresignerFn = async (_client, cmd, opts) => {
      presignCalls.push({ cmd, expiresIn: opts.expiresIn });
      return `https://signed.example.com/mock?exp=${opts.expiresIn}`;
    };

    const provider = new S3StorageProvider(
      {
        bucket: "private-docs",
        region: "us-east-1",
        privateBucket: true,
        downloadFileDuration: 1800,
        authenticationMethod: "s3-iam-role",
      },
      { client: fake.client, presigner },
    );

    const downloadUrl = await provider.getUrl("invoices/inv_1.pdf");
    expect(downloadUrl).toBe("https://signed.example.com/mock?exp=1800");
    expect(presignCalls[0]?.cmd).toBeInstanceOf(GetObjectCommand);

    const presignedUpload = await provider.getPresignedUploadUrl({
      filename: "avatar.webp",
      mimeType: "image/webp",
      folder: "avatars",
      expiresInSeconds: 600,
    });
    expect(presignedUpload.uploadUrl).toBe("https://signed.example.com/mock?exp=600");
    expect(presignedUpload.key).toMatch(/^avatars\/\d+-[a-f0-9]+_avatar\.webp$/);
    expect(presignCalls[1]?.cmd).toBeInstanceOf(PutObjectCommand);
  });

  it("loads cleanly into createZayKernel as default storage provider and mounts presign routes", async () => {
    const fake = createFakeS3Client();
    const presigner: S3PresignerFn = async () => "https://signed.example.com/upload-url";

    const kernel = await createTestZayKernel(
      {
        plugins: [
          s3StoragePlugin({
            bucket: "zay-prod",
            region: "ap-southeast-1",
            fileUrl: "https://cdn.zay.dev",
            authenticationMethod: "s3-iam-role",
            deps: { client: fake.client, presigner },
          }),
        ],
      },
      {
        silentNotifications: true,
        authMiddleware: async (c, next) => {
          c.set("principal", {
            id: "usr_admin",
            email: "admin@zay.local",
            roles: ["super_admin"],
          });
          await next();
        },
      },
    );

    expect(kernel.providers.get("storage").id).toBe("s3");

    const presignRes = await kernel.app.request("/admin/storage-s3/presign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: "shoe.png",
        mimeType: "image/png",
        folder: "products",
      }),
    });
    expect(presignRes.status).toBe(201);
    const presignBody = (await presignRes.json()) as {
      key: string;
      uploadUrl: string;
      url: string;
    };
    expect(presignBody.uploadUrl).toBe("https://signed.example.com/upload-url");
    expect(presignBody.url.startsWith("https://cdn.zay.dev/products/")).toBe(true);

    const downloadRes = await kernel.app.request("/admin/storage-s3/presign-download", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: presignBody.key }),
    });
    expect(downloadRes.status).toBe(200);

    await kernel.shutdown();
  });

  it("supports declarative `{ resolve, options }` plugin loading", async () => {
    const fake = createFakeS3Client();
    const kernel = await createTestZayKernel(
      {
        plugins: [
          {
            resolve: new URL("../src/index.ts", import.meta.url).href,
            options: {
              bucket: "declarative-bucket",
              region: "ap-southeast-1",
              authenticationMethod: "s3-iam-role",
              deps: { client: fake.client },
            },
          },
        ],
      },
      { silentNotifications: true },
    );

    expect(kernel.providers.get("storage").id).toBe("s3");
    expect(kernel.plugins.some((p) => p.name === "@zay/storage-s3")).toBe(true);
    await kernel.shutdown();
  });
});
