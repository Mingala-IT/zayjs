# `create-zay-plugin`

Internal / ZayCore CLI scaffolder for generating **official infrastructure plugins** (`ZayPlugin`: storage, queues, email, payment, search).

> **Building a business feature (e.g. Restaurant, Booking, Loyalty, Subscription)?**
> Use [`create-zay-module`](../create-module/README.md) and `@zay/module-sdk` instead. Custom business capabilities belong in **custom business modules**, not plugins.

## Overview

`create-zay-plugin` generates a ready-to-build TypeScript plugin package containing a backend Hono plugin entrypoint (`src/index.ts`), an Admin UI extension (`src/admin.tsx`), `tsup` build config, and `AGENTS.md` guidelines.

## Usage

```bash
npx create-zay-plugin zay-plugin-loyalty
cd zay-plugin-loyalty
pnpm install && pnpm build
```

You can also pass a custom target directory:

```bash
npx create-zay-plugin @acme/zay-plugin-loyalty ./plugins/loyalty
```

The CLI refuses to write into an existing non-empty directory. Re-run with `--force` to
overwrite generated files; unrelated files in that directory are left untouched:

```bash
npx create-zay-plugin zay-plugin-loyalty --force
```

## Development

```bash
pnpm --filter create-zay-plugin build
pnpm --filter create-zay-plugin typecheck
pnpm --filter create-zay-plugin test
```

## Related Modules

- [Root README](../../README.md)
- [`@zay/types`](../types/README.md)
- [`@zay/admin-sdk`](../admin-sdk/README.md)
