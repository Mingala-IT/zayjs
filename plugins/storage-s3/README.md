# `@zay/storage-s3`

S3-compatible object storage plugin for ZayJS (AWS S3, Cloudflare R2, MinIO, DigitalOcean Spaces).

## Overview

`@zay/storage-s3` registers `S3StorageProvider` in `@zay/core`'s `ProviderRegistry` using `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner`, replacing the default local disk storage provider.

## Features

- **Object Operations**: Upload, delete, batch delete, and public CDN or endpoint URL generation.
- **Presigned URLs**: Generates presigned upload and download URLs, with `privateBucket` support.
- **Admin Routes**: Optionally mounts `/admin/storage-s3/presign` and `/admin/storage-s3/presign-download` (`enablePresignRoutes: true`).
- **Auth Modes**: Supports static access keys (`access-key`) and IAM role credentials (`s3-iam-role`).

## Usage

Register the plugin in `zay.config.ts`:

```ts
import { s3StoragePlugin } from "@zay/storage-s3";

export default {
  plugins: [
    s3StoragePlugin({
      bucket: process.env.S3_BUCKET!,
      region: process.env.S3_REGION!,
      authMode: "access-key",
      accessKeyId: process.env.S3_ACCESS_KEY_ID!,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
    }),
  ],
};
```

## Development

```bash
pnpm --filter @zay/storage-s3 build
pnpm --filter @zay/storage-s3 typecheck
pnpm --filter @zay/storage-s3 test
```

## Related Modules

- [Root README](../../README.md)
- [`@zay/core`](../../packages/core/README.md)
- [`@zay/types`](../../packages/types/README.md)
