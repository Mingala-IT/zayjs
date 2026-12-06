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

## Development

```bash
pnpm --filter create-zay-module build
pnpm --filter create-zay-module typecheck
pnpm --filter create-zay-module test
```
