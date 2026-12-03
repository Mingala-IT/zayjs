import { Hono } from "hono";
import {
  definePlugin,
  type RbacPrincipal,
  type ZayPlugin,
} from "@zay/types";
import { z } from "zod";
import {
  EmailNotificationProvider,
  type NotifyEmailOptions,
} from "./email-notification.provider.js";

export * from "./options.js";
export * from "./templates.js";
export * from "./transports.js";
export * from "./email-notification.provider.js";

const testSendSchema = z.object({
  to: z.string().trim().email("Valid recipient email is required"),
  template: z.string().trim().min(1).optional().default("admin.test"),
  subject: z.string().trim().min(1).optional(),
  data: z.record(z.unknown()).optional(),
});

/**
 * Official `@zay/notify-email` transactional email plugin factory.
 *
 * Registers `EmailNotificationProvider` (`channels: ["email"]`) in Zay's
 * `ProviderRegistry`, auto-subscribes to `fulfillment.shipped` events when
 * orders contain a customer email, and mounts `POST /admin/notify-email/test`.
 */
export function notifyEmailPlugin(options: NotifyEmailOptions): ZayPlugin<Hono> {
  const provider = new EmailNotificationProvider(options);
  let unsubscribeShipped: (() => void) | undefined;

  return definePlugin<Hono>({
    name: "@zay/notify-email",
    version: "0.1.0",
    description:
      "Multi-transport transactional email plugin (Resend, SendGrid, SMTP)",
    compatibility: { core: ">=0.4.0 <1.0.0" },
    capabilities: ["notification", "email", "templates"],

    setup(ctx) {
      ctx.providers.register("notification", provider);
      if (provider.parsed.setAsDefault) {
        ctx.providers.setDefault("notification", provider.id);
      }

      unsubscribeShipped = ctx.events.subscribe(
        "fulfillment.shipped",
        async (payload) => {
          try {
            const orders = await ctx.remoteQuery.graph<{
              id: string;
              displayId?: number;
              email?: string | null;
            }>({
              entity: "order",
              filters: { id: payload.orderId },
              fields: ["id", "displayId", "email"],
            });
            const order = orders[0];
            if (!order?.email) return;

            await provider.send({
              channel: "email",
              to: order.email,
              template: "fulfillment.shipped",
              data: {
                orderId: order.id,
                displayId: order.displayId,
                shipmentId: payload.shipmentId,
                trackingNumber: payload.trackingNumber,
              },
            });
          } catch {
            // Non-blocking async email notification on shipment events
          }
        },
      );

      if (provider.parsed.enableTestRoute) {
        const router = new Hono();

        router.post("/test", async (c) => {
          const principal = c.get("principal" as never) as
            | RbacPrincipal
            | null
            | undefined;
          if (!principal) {
            return c.json({ error: "UNAUTHORIZED", message: "Authentication required" }, 401);
          }
          if (!ctx.rbac.hasPermission(principal, "settings:manage")) {
            return c.json(
              { error: "FORBIDDEN", message: 'Requires permission "settings:manage"' },
              403,
            );
          }

          const body = await c.req.json().catch(() => null);
          const parsed = testSendSchema.safeParse(body);
          if (!parsed.success) {
            return c.json(
              {
                error: "VALIDATION_ERROR",
                message: parsed.error.issues[0]?.message ?? "Invalid request body",
              },
              400,
            );
          }

          const result = await provider.send({
            channel: "email",
            to: parsed.data.to,
            template: parsed.data.template,
            subject:
              parsed.data.subject ??
              `Test email from ${provider.parsed.storeName}`,
            data: parsed.data.data ?? {
              status: "ok",
              transport: provider.parsed.transport,
            },
          });
          return c.json(result, 200);
        });

        ctx.mountAdminRouter("notify-email", router);
      }
    },

    teardown() {
      unsubscribeShipped?.();
      provider.destroy();
    },
  });
}

export default notifyEmailPlugin;
