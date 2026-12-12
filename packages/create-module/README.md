# `create-zay-module`

Official CLI scaffolder for generating **private** or **public** custom business modules on ZayJS.

## Overview

`create-zay-module` scaffolds a self-contained TypeScript module following ZayJS's `defineModule` contract: scoped Drizzle PostgreSQL tables (`mod_<slug>_*`), explicit SQL migrations, a service layer, RBAC-guarded Store/Admin Hono routers, an `@zay/admin-sdk` UI extension (`src/admin.tsx`), and Vitest tests.

## Usage

Scaffold a private local module:

```bash
npx create-zay-module restaurant ./src/modules/restaurant
```

Scaffold a public publishable package module:

```bash
npx create-zay-module @acme/zay-module-loyalty --public
```

The CLI refuses to write into an existing non-empty directory. Re-run with `--force` to overwrite generated files; unrelated files in that directory are left untouched:

```bash
npx create-zay-module restaurant --force
```

## Development

```bash
pnpm --filter create-zay-module build
pnpm --filter create-zay-module typecheck
pnpm --filter create-zay-module test
```

## Related Modules

- [Root README](../../README.md)
- [`@zay/module-sdk`](../module-sdk/README.md)
- [`@zay/admin-sdk`](../admin-sdk/README.md)
- [`create-zay-plugin`](../create-plugin/README.md)
