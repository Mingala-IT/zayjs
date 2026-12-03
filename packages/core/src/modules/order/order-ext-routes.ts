import { Hono } from "hono";
import {
  orderPaymentCollectionLink,
  type LinkRegistry,
  type OrderExtRepository,
} from "@zay/db";
import {
  createDraftOrderSchema,
  createOrderEditSchema,
  createRefundReasonSchema,
  createReturnReasonSchema,
  receiveReturnSchema,
  type EventBusLike,
  type RbacServiceLike,
} from "@zay/types";
import { parseJsonBody, ZayHttpError } from "../../http/utils.js";
import { requirePermission, type ZayHonoEnv } from "../../rbac/middleware.js";
import type { InventoryService } from "../inventory/service.js";
import type { PaymentService } from "../payment/service.js";
import type { OrderService } from "./service.js";

export function createReturnReasonsAdminRouter(
  repo: OrderExtRepository,
  rbac: RbacServiceLike,
): Hono<ZayHonoEnv> {
  const router = new Hono<ZayHonoEnv>();

  router.get("/", requirePermission(rbac, "settings:read"), async (c) => {
    const return_reasons = await repo.listReturnReasons();
    return c.json({ return_reasons, count: return_reasons.length });
  });

  router.post("/", requirePermission(rbac, "settings:manage"), async (c) => {
    const body = await parseJsonBody(c, createReturnReasonSchema);
    const return_reason = await repo.createReturnReason(body);
    return c.json({ return_reason }, 201);
  });

  router.delete("/:id", requirePermission(rbac, "settings:manage"), async (c) => {
    const id = c.req.param("id");
    const deleted = await repo.deleteReturnReason(id);
    if (!deleted) throw new ZayHttpError(404, "NOT_FOUND", "Return reason not found");
    return c.json({ id, deleted: true });
  });

  return router;
}

export function createRefundReasonsAdminRouter(
  repo: OrderExtRepository,
  rbac: RbacServiceLike,
): Hono<ZayHonoEnv> {
  const router = new Hono<ZayHonoEnv>();

  router.get("/", requirePermission(rbac, "settings:read"), async (c) => {
    const refund_reasons = await repo.listRefundReasons();
    return c.json({ refund_reasons, count: refund_reasons.length });
  });

  router.post("/", requirePermission(rbac, "settings:manage"), async (c) => {
    const body = await parseJsonBody(c, createRefundReasonSchema);
    const refund_reason = await repo.createRefundReason(body);
    return c.json({ refund_reason }, 201);
  });

  router.delete("/:id", requirePermission(rbac, "settings:manage"), async (c) => {
    const id = c.req.param("id");
    const deleted = await repo.deleteRefundReason(id);
    if (!deleted) throw new ZayHttpError(404, "NOT_FOUND", "Refund reason not found");
    return c.json({ id, deleted: true });
  });

  return router;
}

export function createDraftOrdersAdminRouter(deps: {
  orderExtRepo: OrderExtRepository;
  orderService: OrderService;
  paymentService: PaymentService;
  linkRegistry: LinkRegistry;
  events: EventBusLike;
  rbac: RbacServiceLike;
}): Hono<ZayHonoEnv> {
  const router = new Hono<ZayHonoEnv>();

  router.get("/", requirePermission(deps.rbac, "orders:read"), async (c) => {
    const draft_orders = await deps.orderExtRepo.listDraftOrders();
    return c.json({ draft_orders, count: draft_orders.length });
  });

  router.get("/:id", requirePermission(deps.rbac, "orders:read"), async (c) => {
    const draft_order = await deps.orderExtRepo.findDraftOrderById(c.req.param("id"));
    if (!draft_order) throw new ZayHttpError(404, "NOT_FOUND", "Draft order not found");
    return c.json({ draft_order });
  });

  router.post("/", requirePermission(deps.rbac, "orders:write"), async (c) => {
    const body = await parseJsonBody(c, createDraftOrderSchema);
    const draft_order = await deps.orderExtRepo.createDraftOrder(body);
    return c.json({ draft_order }, 201);
  });

  router.post(
    "/:id/convert",
    requirePermission(deps.rbac, "orders:write"),
    async (c) => {
      const draftId = c.req.param("id");
      const draft = await deps.orderExtRepo.findDraftOrderById(draftId);
      if (!draft) throw new ZayHttpError(404, "NOT_FOUND", "Draft order not found");
      if (draft.status !== "open") {
        throw new ZayHttpError(
          400,
          "INVALID_DRAFT_STATUS",
          `Draft order is already ${draft.status}`,
        );
      }

      const { collection } = await deps.paymentService.authorizeCollection({
        amount: draft.total,
        currencyCode: draft.currencyCode,
        referenceId: draft.id,
      });

      const order = await deps.orderService.create({
        regionId: draft.regionId,
        salesChannelId: draft.salesChannelId,
        customerId: draft.customerId,
        email: draft.email,
        currencyCode: draft.currencyCode,
        subtotal: draft.subtotal,
        discountTotal: 0,
        shippingTotal: draft.shippingTotal,
        taxTotal: draft.taxTotal,
        total: draft.total,
        shippingAddress: draft.shippingAddress,
        paymentStatus: "authorized",
        items: draft.items.map((item) => ({
          productId: item.productId ?? "draft",
          variantId: item.variantId ?? "draft",
          title: item.title,
          variantTitle: item.variantTitle,
          sku: item.sku,
          unitPrice: item.unitPrice,
          quantity: item.quantity,
          subtotal: item.subtotal,
        })),
        metadata: { draftOrderId: draft.id, note: draft.note },
      });

      await deps.linkRegistry.createLink(
        orderPaymentCollectionLink,
        order.id,
        collection.id,
      );
      const updatedDraft = await deps.orderExtRepo.markDraftOrderCompleted(
        draft.id,
        order.id,
      );

      await deps.events.emit("order.placed", {
        orderId: order.id,
        total: order.total,
        currencyCode: order.currencyCode,
      });

      return c.json({ draft_order: updatedDraft, order }, 201);
    },
  );

  router.post(
    "/:id/cancel",
    requirePermission(deps.rbac, "orders:write"),
    async (c) => {
      const draft = await deps.orderExtRepo.cancelDraftOrder(c.req.param("id"));
      if (!draft) throw new ZayHttpError(404, "NOT_FOUND", "Draft order not found");
      return c.json({ draft_order: draft });
    },
  );

  router.delete("/:id", requirePermission(deps.rbac, "orders:write"), async (c) => {
    const id = c.req.param("id");
    const deleted = await deps.orderExtRepo.deleteDraftOrder(id);
    if (!deleted) throw new ZayHttpError(404, "NOT_FOUND", "Draft order not found");
    return c.json({ id, deleted: true });
  });

  return router;
}

export function createOrderAdvancedRouter(deps: {
  orderExtRepo: OrderExtRepository;
  orderService: OrderService;
  inventoryService: InventoryService;
  linkRegistry: LinkRegistry;
  rbac: RbacServiceLike;
}): Hono<ZayHonoEnv> {
  const router = new Hono<ZayHonoEnv>();

  // Receive a return and optionally restock inventory
  router.post(
    "/:id/returns/:returnId/receive",
    requirePermission(deps.rbac, "orders:write"),
    async (c) => {
      const orderId = c.req.param("id");
      const returnId = c.req.param("returnId");
      const order = await deps.orderService.retrieve(orderId);
      if (!order) throw new ZayHttpError(404, "NOT_FOUND", "Order not found");

      const targetReturn = order.returns.find((r) => r.id === returnId);
      if (!targetReturn) {
        throw new ZayHttpError(404, "NOT_FOUND", "Return not found for this order");
      }

      const body = await parseJsonBody(c, receiveReturnSchema, { allowEmpty: true });
      const itemsToReceive =
        body.items && body.items.length > 0 ? body.items : targetReturn.items;

      if (body.restock && body.locationId) {
        for (const retItem of itemsToReceive) {
          const line = order.items.find((i) => i.id === retItem.orderItemId);
          if (!line) continue;
          const { map } = await deps.linkRegistry.findLinkedIds(
            "product_variant",
            "inventory_item",
            [line.variantId],
          );
          const invItemId = map.get(line.variantId)?.[0];
          if (invItemId) {
            await deps.inventoryService
              .adjustLevel(invItemId, body.locationId, { delta: retItem.quantity })
              .catch(() => {});
          }
        }
      }

      const received = await deps.orderExtRepo.markReturnReceived(returnId, {
        locationId: body.locationId ?? null,
        items: itemsToReceive,
      });

      const actor = c.get("principal")?.email ?? c.get("principal")?.id ?? null;
      await deps.orderService
        .addEvent(orderId, {
          type: "order.note",
          actor,
          message: body.restock
            ? `Return ${returnId} received & restocked`
            : `Return ${returnId} received`,
          metadata: { returnId, restocked: body.restock, locationId: body.locationId },
        })
        .catch(() => {});

      return c.json({ return: received });
    },
  );

  // Order edits / changes
  router.get("/:id/changes", requirePermission(deps.rbac, "orders:read"), async (c) => {
    const changes = await deps.orderExtRepo.listOrderChanges(c.req.param("id"));
    return c.json({ order_changes: changes, count: changes.length });
  });

  router.post("/:id/edits", requirePermission(deps.rbac, "orders:write"), async (c) => {
    const orderId = c.req.param("id");
    const order = await deps.orderService.retrieve(orderId);
    if (!order) throw new ZayHttpError(404, "NOT_FOUND", "Order not found");
    const body = await parseJsonBody(c, createOrderEditSchema);
    const actor = c.get("principal")?.email ?? c.get("principal")?.id ?? null;
    const change = await deps.orderExtRepo.applyOrderChange(orderId, body.actions, actor);

    await deps.orderService
      .addEvent(orderId, {
        type: "order.note",
        actor,
        message: `Order edited (${body.actions.length} change${body.actions.length > 1 ? "s" : ""})`,
        metadata: { changeId: change.id, differenceAmount: change.differenceAmount },
      })
      .catch(() => {});

    const updatedOrder = await deps.orderService.retrieve(orderId);
    return c.json({ order_change: change, order: updatedOrder }, 201);
  });

  return router;
}
