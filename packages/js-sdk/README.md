# `@zay/js-sdk`

Typed HTTP client SDK for ZayJS Storefront, Admin, React Native, and server-to-server integrations.

## Overview

`@zay/js-sdk` wraps ZayJS HTTP endpoints with typed `.store`, `.admin`, and `.auth` namespaces, automatic `Idempotency-Key` support on mutating requests, and pluggable authentication strategies.

## Responsibilities

- Expose typed methods for Store, Admin, Auth, Search, Payments, Uploads, and Workflows.
- Support cookie sessions (web), bearer tokens with `TokenStorage` (React Native), and API keys (`sk_zay_*` / `pk_zay_*`).
- Surface structured API errors (`ZayApiError`) including 409 idempotency conflicts.

## Usage

```ts
import { createZaySDK } from "@zay/js-sdk";

const sdk = createZaySDK({
  baseUrl: "http://localhost:9000",
  auth: { type: "cookie" },
});

const { products } = await sdk.store.products.list();
```

## Development

```bash
pnpm --filter @zay/js-sdk build
pnpm --filter @zay/js-sdk typecheck
pnpm --filter @zay/js-sdk test
```

## Related Modules

- [Root README](../../README.md)
- [`@zay/types`](../types/README.md)
- [`@zay/admin`](../../apps/admin/README.md)
- [`@zay/storefront`](../../apps/storefront/README.md)
