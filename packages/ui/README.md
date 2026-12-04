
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

See the package source for Tailwind CSS v4 setup.

## Development

```bash
pnpm --filter @zay/ui build
pnpm --filter @zay/ui typecheck
pnpm --filter @zay/ui test
```

## Related Modules

- [Root README](../../README.md)
- [`@zay/admin`](../../apps/admin/README.md)
- [`@zay/storefront`](../../apps/storefront/README.md)
