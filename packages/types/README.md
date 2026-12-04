# `@zay/types`

Shared TypeScript contracts, DTOs, provider interfaces, and plugin definitions for ZayJS.

## Overview

`@zay/types` is the contract layer shared across `@zay/db`, `@zay/core`, `@zay/js-sdk`, `@zay/admin-sdk`, plugins, and frontend apps. It contains no runtime database or HTTP implementations.

## Responsibilities

- Define commerce DTOs (products, variants, carts, orders, fulfillments, payments, promotions, inventory, regions, taxes).
- Define provider interfaces (`PaymentProvider`, `FulfillmentProvider`, `TaxProvider`, `StorageProvider`, `NotificationProvider`, `SearchProvider`).
- Define plugin contracts (`definePlugin`, `ZayPlugin`, `PluginCompatibility`) and RBAC/workflow interfaces.

## Usage

```ts
import { definePlugin, type OrderDTO, type PaymentProvider } from "@zay/types";
```

## Development

```bash
pnpm --filter @zay/types build
pnpm --filter @zay/types typecheck
```

## Related Modules

- [Root README](../../README.md)
- [`@zay/core`](../core/README.md)
- [`@zay/db`](../db/README.md)
- [`@zay/js-sdk`](../js-sdk/README.md)
