import { Hono } from "hono";
import type { OutboxRepository, WebhookRepository } from "@zay/db";
import {
  createWebhookSchema,
  updateWebhookSchema,
  type RbacServiceLike,
  type WebhookEndpointDTO,
} from "@zay/types";
import type { DurableEventBus } from "../../events/durable-event-bus.js";
import { parseJsonBody, ZayHttpError } from "../../http/utils.js";
import { requirePermission, type ZayHonoEnv } from "../../rbac/middleware.js";

function sanitizeWebhook(hook: WebhookEndpointDTO): Omit<WebhookEndpointDTO, "secret"> {
  const { secret: _hidden, ...safe } = hook;
  return safe;
}

export function createWebhooksAdminRouter(
  webhookRepo: WebhookRepository,
  rbac: RbacServiceLike,
): Hono<ZayHonoEnv> {
  const router = new Hono<ZayHonoEnv>();

  router.get("/", requirePermission(rbac, "settings:read"), async (c) => {
    const items = await webhookRepo.list();
    return c.json({
      webhooks: items.map(sanitizeWebhook),
      count: items.length,
    });
  });

  router.post("/", requirePermission(rbac, "settings:manage"), async (c) => {
    const input = await parseJsonBody(c, createWebhookSchema);
    const webhook = await webhookRepo.create(input);
    // Secret is returned once on creation for HMAC-SHA256 verification setup
    return c.json({ webhook }, 201);
  });

  router.patch("/:id", requirePermission(rbac, "settings:manage"), async (c) => {
    const input = await parseJsonBody(c, updateWebhookSchema);
    const updated = await webhookRepo.update(c.req.param("id"), input);
    if (!updated) throw new ZayHttpError(404, "NOT_FOUND", "Webhook not found");
    return c.json({ webhook: sanitizeWebhook(updated) });
  });

  router.delete("/:id", requirePermission(rbac, "settings:manage"), async (c) => {
    const deleted = await webhookRepo.delete(c.req.param("id"));
    if (!deleted) throw new ZayHttpError(404, "NOT_FOUND", "Webhook not found");
    return c.json({ id: c.req.param("id"), deleted: true });
  });

  return router;
}

export function createOutboxAdminRouter(
  outboxRepo: OutboxRepository,
  eventBus: DurableEventBus,
  rbac: RbacServiceLike,
): Hono<ZayHonoEnv> {
  const router = new Hono<ZayHonoEnv>();

  router.get("/", requirePermission(rbac, "settings:read"), async (c) => {
    const rawLimit = Number(c.req.query("limit") ?? "50");
    const limit = Number.isFinite(rawLimit) ? Math.min(200, Math.max(1, rawLimit)) : 50;
    const events = await outboxRepo.list(limit);
    return c.json({ events, count: events.length });
  });

  router.post("/flush", requirePermission(rbac, "settings:manage"), async (c) => {
    const summary = await eventBus.flush();
    return c.json({ flushed: true, ...summary });
  });

  return router;
}
