# `@zay/utils`

Isomorphic zero-dependency runtime utilities shared across ZayJS server, SDK, and frontend applications.

## Overview

`@zay/utils` provides pure helpers for minor/major currency math and `Intl` formatting, order number formatting, safe user-facing error sanitization, wildcard RBAC permission matching, Unicode-safe handle slugification, SemVer range evaluation, and ISO country/currency presets.

## Responsibilities

- **Currency Math & Formatting**: `getCurrencyDecimals`, `toMajorAmount`, `toMinorAmount`, `formatCurrencyAmount`, and `ReadonlySet` definitions for zero-decimal (`MMK`, `JPY`, `VND`, `KRW`) and three-decimal (`BHD`, `KWD`) currencies.
- **Error Sanitization**: `getUserErrorMessage`, `formatActionError`, and `isTechnicalErrorMessage` to map structured `ZAY_ERROR_CODES` while redacting SQL/stack traces.
- **RBAC Permissions**: `matchPermission` and `hasPermissionMatch` wildcard permission matching (`*`, `resource:*`, exact).
- **Handles & SemVer**: `slugifyHandle`, `isValidHandle`, `parseSemver`, `compareSemver`, and `satisfiesSemverRange`.
- **Locale Presets**: `COUNTRY_PRESETS`, `COUNTRY_OPTIONS`, `CURRENCY_OPTIONS`, and `getCountryPreset`.

## Usage

```ts
import {
  formatCurrencyAmount,
  formatOrderNumber,
  hasPermissionMatch,
  slugifyHandle,
} from "@zay/utils";

formatCurrencyAmount(2500, "usd"); // "$25.00"
formatOrderNumber(42); // "#0042"
slugifyHandle("Zay Studio Tee"); // "zay-studio-tee"
hasPermissionMatch(["products:*"], "products:read"); // true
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
- [`@zay/admin-sdk`](../admin-sdk/README.md)
