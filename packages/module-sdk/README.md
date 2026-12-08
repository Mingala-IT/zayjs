# `@zay/module-sdk`

Official SDK for building **private** and **public** custom business modules on the ZayJS commerce framework.

## Ownership Model

- **ZayCore** owns `@zay/core`, core commerce modules, and official infrastructure plugins (currently `@zay/queue-bullmq`; planned: `@zay/storage-s3`, `@zay/notify-email`).
- **ZayJS Developers** build custom business capabilities (e.g. Restaurant, Booking, Loyalty, Subscription, Rental) using `defineModule()` from `@zay/module-sdk`.

Private and public modules share the exact same runtime contract and lifecycle.

## Trust & Database Ownership Model

- Custom modules execute as **trusted in-process JavaScript** (no JS VM sandbox).
- `tablePrefix` (`mod_<slug>_`) and `ownedTables` enforce **table ownership and collision prevention** at registration and migration planning time, not row/SQL-level sandboxing.
- For production deployments on plain Node `>=20`, compile modules to `dist/index.js` (`pnpm build`).

## Quick Example

```ts
import { Hono } from "hono";
import { z } from "zod";
import { defineModule } from "@zay/module-sdk";

export default defineModule({
  manifest: {
    name: "restaurant",
    version: "0.1.0",
    description: "Table reservations and menu management",
    distribution: "private",
    compatibility: { core: "^0.4.0", sdk: "^0.1.0" },
  },
  configSchema: z.object({
    defaultTurnMinutes: z.number().int().positive().default(90),
  }),
  register(ctx) {
    const router = new Hono();
    router.get("/health", (c) => c.json({ ok: true, turnMinutes: ctx.config.defaultTurnMinutes }));
    ctx.mountStoreRouter("restaurant", router);
  },
});
```
