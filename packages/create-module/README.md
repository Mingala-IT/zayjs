# `create-zay-module`

Official CLI scaffolder for generating **private** or **public** custom business modules on ZayJS.

## Usage

Scaffold a private local module:

```bash
npx create-zay-module restaurant ./src/modules/restaurant
```

Scaffold a public publishable package module:

```bash
npx create-zay-module @acme/zay-module-loyalty --public
```

The CLI refuses to write into an existing non-empty directory. Re-run with `--force` to
overwrite generated files; unrelated files in that directory are left untouched:

```bash
npx create-zay-module restaurant --force
```

## Development

```bash
pnpm --filter create-zay-module build
pnpm --filter create-zay-module typecheck
pnpm --filter create-zay-module test
```
