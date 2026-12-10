# `@zay/ui`

Accessible and composable React UI library for ZayJS, built with Base UI and Tailwind CSS v4.

## Overview

`@zay/ui` provides reusable React components for ZayJS Admin, Storefront, and standalone applications.

## Features

- **Primitives**: Buttons, inputs, selections, and form controls.
- **Overlays**: Dialogs, drawers, popovers, and menus.
- **Forms**: Fields, validation, date pickers, and inputs.
- **Data Display**: Tables, badges, avatars, and pagination.
- **Layout**: Cards, sidebars, tabs, and navigation.
- **Feedback**: Alerts, toasts, and loading indicators.
- **Commerce**: Product, pricing, inventory, and order components.
- **Theming**: Design tokens and dark mode support.

## Usage

```tsx
import { Button, Card, CardContent } from "@zay/ui";

export function Example() {
  return (
    <Card>
      <CardContent>
        <Button>Continue</Button>
      </CardContent>
    </Card>
  );
}
```

Import CSS tokens in your application:

```ts
import "@zay/ui/tokens.css";
```

## Subpath Exports

Import from a subpath to keep bundles small and dependencies explicit. Every subpath is declared in `package.json` `exports` and mirrors one `src/<area>` folder:

| Subpath                | Folder             | Contents                                                                                                          |
| ---------------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------- |
| `@zay/ui`              | `src/index.ts`     | Barrel re-export of every area below, plus `cn` and `ZayLogo`                                                     |
| `@zay/ui/primitives`   | `src/primitives`   | `Button`, `Input`, `Select`, `Checkbox`, `Switch`, `RadioGroup`, `Label`, `Separator`, `Skeleton`, `Spinner`      |
| `@zay/ui/overlays`     | `src/overlays`     | `DialogModal`, `Drawer`, `Popover`, `DropdownMenu`, tooltips                                                      |
| `@zay/ui/forms`        | `src/forms`        | `Field`, `Form`, `Combobox`, `NumberInput`, `DatePicker`, `DateTimePicker`, `DateRangePicker`                     |
| `@zay/ui/data-display` | `src/data-display` | `Badge`, `Avatar`, `DataTable`, `Pagination`, `Progress`, `Skeleton`, `Table`                                     |
| `@zay/ui/layout`       | `src/layout`       | `Card`, `PageHeader`, `Sidebar`, `Tabs`, navigation                                                               |
| `@zay/ui/feedback`     | `src/feedback`     | `Alert`, `Toast`/`useToast`, loading states                                                                       |
| `@zay/ui/commerce`     | `src/commerce`     | `ProductCard`, `PriceDisplay`, `DiscountBadge`, `CurrencyInput`, `StatusBadge`, `StockIndicator`, `OrderTimeline` |
| `@zay/ui/tokens.css`   | `src/tokens.css`   | CSS custom properties for light and dark themes                                                                   |

```tsx
import { Button } from "@zay/ui/primitives";
import { PriceDisplay, getCurrencyDecimalDigits } from "@zay/ui/commerce";
```

## Theming and Dark Mode

Components consume CSS custom properties from `@zay/ui/tokens.css` through arbitrary-value utilities such as `text-[var(--zay-fg,#0f172a)]`, so they follow the host theme without extra props:

1. Import `@zay/ui/tokens.css` once in the application entry point.
2. Toggle dark mode by adding the `dark` class or `data-theme="dark"` to the document root.
3. Override any `--zay-*` token to brand the surfaces; every component carries a light-mode fallback so it still renders correctly when tokens are absent.

## Currency Precision

`@zay/ui` is a leaf package with zero `@zay/*` dependencies, so it mirrors the ISO minor-unit table used by `@zay/utils`:

- `getCurrencyDecimalDigits("MMK")` → `0`, `getCurrencyDecimalDigits("USD")` → `2`, `getCurrencyDecimalDigits("KWD")` → `3`.
- `PriceDisplay` and `ProductCard` derive precision from `currencyCode`; pass `decimalDigits` only to override it deliberately.
- `formatMinorUnits(amountMinor, currencyCode, { locale })` is exported for consumers that need the exact same string outside a component.

## Development

```bash
pnpm --filter @zay/ui build
pnpm --filter @zay/ui typecheck
pnpm --filter @zay/ui test
```

Tests live in `tests/` and run on Vitest with jsdom plus `@testing-library/react`:
`tests/primitives.test.tsx`, `tests/forms-and-data.test.tsx`, `tests/overlays-and-feedback.test.tsx`,
`tests/layout.test.tsx`, `tests/commerce.test.tsx`, `tests/pricing.test.tsx`, and
`tests/date-picker.test.tsx`.

## Related Modules

- [Root README](../../README.md)
- [`@zay/admin`](../../apps/admin/README.md)
- [`@zay/storefront`](../../apps/storefront/README.md)
