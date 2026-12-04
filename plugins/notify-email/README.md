# `@zay/notify-email`

Multi-transport transactional email plugin for ZayJS supporting Resend, SendGrid, and SMTP.

## Overview

`@zay/notify-email` registers `EmailNotificationProvider` (`channels: ["email"]`) into `@zay/core`'s `ProviderRegistry`, subscribes to `fulfillment.shipped` events, renders built-in HTML/text email templates, and mounts `POST /admin/notify-email/test`.

## Features

- **Transports**: Resend HTTP API, SendGrid HTTP API, and SMTP via `nodemailer`.
- **Built-in Templates**: Renders `order.placed`, `fulfillment.shipped`, team invite, password reset, and `admin.test` templates with XSS escaping and currency formatting.
- **Admin Test Endpoint**: `POST /admin/notify-email/test` protected by Admin auth/RBAC.

## Usage

Register the plugin in `zay.config.ts`:

```ts
import { notifyEmailPlugin } from "@zay/notify-email";

export default {
  plugins: [
    notifyEmailPlugin({
      transport: "resend",
      apiKey: process.env.RESEND_API_KEY!,
      from: "store@example.com",
    }),
  ],
};
```

Or use declarative plugin loading:

```ts
plugins: [
  {
    resolve: "@zay/notify-email",
    options: {
      transport: "smtp",
      host: process.env.SMTP_HOST,
      port: 587,
      from: "store@example.com",
    },
  },
]
```

## Development

```bash
pnpm --filter @zay/notify-email build
pnpm --filter @zay/notify-email typecheck
pnpm --filter @zay/notify-email test
```

## Related Modules

- [Root README](../../README.md)
- [`@zay/core`](../../packages/core/README.md)
- [`@zay/types`](../../packages/types/README.md)
