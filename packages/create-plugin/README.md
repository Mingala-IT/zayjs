# `create-zay-plugin`

CLI scaffolder for generating standalone ZayJS commerce plugins.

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
