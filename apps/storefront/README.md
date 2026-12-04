# Zay Storefront (`@zay/storefront`)

Customer-facing e-commerce web application built with Next.js 15 App Router.

## Overview

`@zay/storefront` renders the product catalog, product detail views, shopping bag drawer, checkout flow, order confirmation, and customer account portal. All API interactions go through `@zay/js-sdk` using cookie-based customer sessions (`/auth/store/*`).

## Responsibilities

- Render SSR and dynamic storefront routes (`/`, `/products/[id]`, `/checkout`, `/orders/[id]`, `/account`).
- Manage cart, checkout, and customer profile/addresses via `@zay/js-sdk` and TanStack Query.
- Style pages with Tailwind CSS v4 and `@zay/ui` components.

## Features

- **Catalog & Search**: Collection filtering, product search, variant selection, and multi-currency price display.
- **Cart & Checkout**: Persistent cart drawer, shipping option selection, promo codes, payment session selection, and order confirmation.
- **Customer Account**: Sign-up, sign-in, password reset, profile editing, saved addresses, and order history.

## Development

```bash
# Start storefront dev server (port 3000)
pnpm --filter @zay/storefront dev

# Build production Next.js app
pnpm --filter @zay/storefront build

# Start production server
pnpm --filter @zay/storefront start

# Type-check
pnpm --filter @zay/storefront typecheck
```

### Environment Variables

- `NEXT_PUBLIC_ZAY_SERVER_URL` (optional explicit API base URL; defaults to `@zay/config` resolution)
- `STOREFRONT_PORT` (optional, default `3000`)

## Architecture Notes

- Uses `@source "../../../../packages/ui/src";` in `src/app/globals.css` so Tailwind CSS v4 includes `@zay/ui` utility classes.
- Organized by domain under `src/features/{catalog,cart,checkout,orders,account}`.

## Related Modules

- [Root README](../../README.md)
- [`@zay/ui`](../../packages/ui/README.md)
- [`@zay/js-sdk`](../../packages/js-sdk/README.md)
- [`@zay/server`](../server/README.md)
