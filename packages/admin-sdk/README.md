# `@zay/admin-sdk`

Plugin extension and RBAC permission helpers for `@zay/admin`.

## Overview

`@zay/admin-sdk` enables external ZayJS plugins to register Admin UI widgets into named zones, add navigation routes, and gate visibility using wildcard-capable RBAC permissions.

## Responsibilities

- Provide `defineAdminExtension(...)` for declaring Admin widgets and routes.
- Collect, sort, and permission-filter plugin extensions for `@zay/admin`.
- Match exact and wildcard permissions (`products:*`, `*`) consistently with backend RBAC.

## Usage

```tsx
import { defineAdminExtension } from "@zay/admin-sdk";

export const adminExtension = defineAdminExtension({
  pluginName: "my-plugin",
  widgets: [
    {
      id: "order-note-widget",
      zone: "order.details.after",
      order: 50,
      requiredPermission: "orders:read",
      component: () => <div>Custom widget</div>,
    },
  ],
});
```

## Development

```bash
pnpm --filter @zay/admin-sdk build
pnpm --filter @zay/admin-sdk typecheck
pnpm --filter @zay/admin-sdk test
```

## Related Modules

- [Root README](../../README.md)
- [`@zay/admin`](../../apps/admin/README.md)
- [`create-zay-plugin`](../create-plugin/README.md)
