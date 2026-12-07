import { Hono } from "hono";
import { ZodError } from "zod";
import {
  InsufficientInventoryError,
  variantInventoryItemLink,
  type LinkRegistry,
} from "@zay/db";
import type { RbacServiceLike } from "@zay/types";
import { requirePermission, type ZayHonoEnv } from "../../rbac/middleware.js";
import type { InventoryService } from "./service.js";

export function createInventoryAdminRouter(
  inventoryService: InventoryService,
  rbac: RbacServiceLike,
  linkRegistry?: LinkRegistry,
): Hono<ZayHonoEnv> {
  const router = new Hono<ZayHonoEnv>();

  router.get("/", requirePermission(rbac, "inventory:read"), async (c) => {
    const allItems = await inventoryService.listItems();
    const query = c.req.query("q")?.trim().toLowerCase();
    const limitParam = c.req.query("limit");
    const parsedLimit = limitParam ? Number(limitParam) : undefined;

    let filtered = allItems;
    if (query) {
      filtered = allItems.filter(
        (item) =>
          (item.sku ?? "").toLowerCase().includes(query) ||
          (item.title ?? "").toLowerCase().includes(query) ||
          item.id.toLowerCase().includes(query),
      );
    }

    const total = filtered.length;
    const inventory_items =
      parsedLimit && Number.isFinite(parsedLimit) && parsedLimit > 0
        ? filtered.slice(0, Math.min(Math.floor(parsedLimit), 200))
        : filtered;

    return c.json({ inventory_items, count: total });
  });

  router.get("/:id", requirePermission(rbac, "inventory:read"), async (c) => {
    const inventory_item = await inventoryService.retrieveItem(c.req.param("id"));
    if (!inventory_item) {
      return c.json({ error: "NOT_FOUND", message: "Inventory item not found" }, 404);
    }
    return c.json({ inventory_item });
  });

  router.post("/", requirePermission(rbac, "inventory:write"), async (c) => {
    try {
      const body = (await c.req.json()) as Record<string, unknown>;
      const variantId =
        typeof body.variantId === "string" && body.variantId.trim().length > 0
          ? body.variantId.trim()
          : undefined;
      const inventory_item = await inventoryService.createItem(body);
      if (variantId && linkRegistry) {
        await linkRegistry.createLink(
          variantInventoryItemLink,
          variantId,
          inventory_item.id,
        );
      }
      return c.json(
        { inventory_item, ...(variantId ? { linked_variant_id: variantId } : {}) },
        201,
      );
    } catch (err) {
      if (err instanceof ZodError) {
        return c.json({ error: "VALIDATION_ERROR", issues: err.issues }, 400);
      }
      throw err;
    }
  });

  router.post(
    "/:id/location-levels",
    requirePermission(rbac, "inventory:write"),
    async (c) => {
      try {
        const body = await c.req.json();
        const inventory_level = await inventoryService.upsertLevel(
          c.req.param("id"),
          body,
        );
        return c.json({ inventory_level }, 201);
      } catch (err) {
        if (err instanceof ZodError) {
          return c.json({ error: "VALIDATION_ERROR", issues: err.issues }, 400);
        }
        throw err;
      }
    },
  );

  router.patch(
    "/:id/location-levels/:locationId",
    requirePermission(rbac, "inventory:write"),
    async (c) => {
      try {
        const body = await c.req.json();
        const inventory_level = await inventoryService.adjustLevel(
          c.req.param("id"),
          c.req.param("locationId"),
          body,
        );
        if (!inventory_level) {
          return c.json({ error: "NOT_FOUND", message: "Inventory level not found" }, 404);
        }
        return c.json({ inventory_level });
      } catch (err) {
        if (err instanceof ZodError) {
          return c.json({ error: "VALIDATION_ERROR", issues: err.issues }, 400);
        }
        throw err;
      }
    },
  );

  router.delete("/:id", requirePermission(rbac, "inventory:write"), async (c) => {
    const deleted = await inventoryService.deleteItem(c.req.param("id"));
    if (!deleted) {
      return c.json({ error: "NOT_FOUND", message: "Inventory item not found" }, 404);
    }
    return c.json({ id: c.req.param("id"), deleted: true });
  });

  return router;
}

export function createReservationAdminRouter(
  inventoryService: InventoryService,
  rbac: RbacServiceLike,
): Hono<ZayHonoEnv> {
  const router = new Hono<ZayHonoEnv>();

  router.get("/", requirePermission(rbac, "inventory:read"), async (c) => {
    const inventoryItemId = c.req.query("inventory_item_id");
    const lineItemId = c.req.query("line_item_id");
    const reservations = await inventoryService.listReservations({
      inventoryItemId,
      lineItemId,
    });
    return c.json({ reservations, count: reservations.length });
  });

  router.post("/", requirePermission(rbac, "inventory:write"), async (c) => {
    try {
      const body = await c.req.json();
      const reservation = await inventoryService.createReservation(body);
      return c.json({ reservation }, 201);
    } catch (err) {
      if (err instanceof ZodError) {
        return c.json({ error: "VALIDATION_ERROR", issues: err.issues }, 400);
      }
      if (err instanceof InsufficientInventoryError) {
        return c.json(
          {
            error: "INSUFFICIENT_INVENTORY",
            message: err.message,
            available: err.available,
            requested: err.requested,
          },
          409,
        );
      }
      throw err;
    }
  });

  router.delete("/:id", requirePermission(rbac, "inventory:write"), async (c) => {
    const deleted = await inventoryService.deleteReservation(c.req.param("id"));
    if (!deleted) {
      return c.json({ error: "NOT_FOUND", message: "Reservation not found" }, 404);
    }
    return c.json({ id: c.req.param("id"), deleted: true });
  });

  return router;
}
