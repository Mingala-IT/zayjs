# `@zay/utils`

Isomorphic runtime utilities shared across ZayJS server, SDK, and frontend applications.

## Overview

`@zay/utils` provides zero-dependency pure helpers for minor/major currency math, currency formatting (`Intl`), order number formatting, date/error formatting, Unicode-safe handle slugification, and SemVer range matching.

## Responsibilities

- Convert and format currency amounts with zero-decimal (`MMK`, `JPY`) and three-decimal (`BHD`, `KWD`) awareness.
- Generate and validate URL handles (`slugifyHandle`, `isValidHandle`) with Unicode/Myanmar support.
- Parse and compare SemVer ranges for plugin compatibility checks (`satisfiesSemverRange`).

## Usage

```ts
import { formatCurrencyAmount, formatOrderNumber, slugifyHandle } from "@zay/utils";

formatCurrencyAmount(2500, "usd"); // "$25.00"
formatOrderNumber(42); // "#1042" (or formatted order number)
slugifyHandle("Zay Studio Tee"); // "zay-studio-tee"
```

## Development

```bash
pnpm --filter @zay/utils build
pnpm --filter @zay/utils typecheck
pnpm --filter @zay/utils test
```

## Related Modules

- [Root README](../../README.md)
- [`@zay/core`](../core/README.md)
- [`@zay/js-sdk`](../js-sdk/README.md)
