import { Hono } from "hono";
import { ZodError } from "zod";
import { InsufficientInventoryError } from "@zay/db";
import type { RbacServiceLike } from "@zay/types";
import { requirePermission, type ZayHonoEnv } from "../../rbac/middleware.js";
import type { InventoryService } from "./service.js";

export function createInventoryAdminRouter(
  inventoryService: InventoryService,
  rbac: RbacServiceLike,
): Hono<ZayHonoEnv> {
  const router = new Hono<ZayHonoEnv>();

  router.get("/", requirePermission(rbac, "inventory:read"), async (c) => {
    const inventory_items = await inventoryService.listItems();
    return c.json({ inventory_items, count: inventory_items.length });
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
      const body = await c.req.json();
      const inventory_item = await inventoryService.createItem(body);
      return c.json({ inventory_item }, 201);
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
