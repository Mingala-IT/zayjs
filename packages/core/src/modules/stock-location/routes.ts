import { Hono } from "hono";
import { z, ZodError } from "zod";
import { salesChannelStockLocationLink, type LinkRegistry } from "@zay/db";
import type { RbacServiceLike } from "@zay/types";
import { requirePermission, type ZayHonoEnv } from "../../rbac/middleware.js";
import type { StockLocationService } from "./service.js";

const salesChannelEntrySchema = z.union([
  z.string().min(1),
  z.object({
    salesChannelId: z.string().min(1),
    priority: z.number().int().min(0).optional(),
  }),
]);

const batchSalesChannelsSchema = z.object({
  add: z.array(salesChannelEntrySchema).optional().default([]),
  remove: z.array(z.string().min(1)).optional().default([]),
});

export function createStockLocationAdminRouter(
  stockLocationService: StockLocationService,
  linkRegistry: LinkRegistry,
  rbac: RbacServiceLike,
): Hono<ZayHonoEnv> {
  const router = new Hono<ZayHonoEnv>();

  router.get("/", requirePermission(rbac, "inventory:read"), async (c) => {
    const stock_locations = await stockLocationService.list();
    return c.json({ stock_locations, count: stock_locations.length });
  });

  router.get("/:id", requirePermission(rbac, "inventory:read"), async (c) => {
    const stock_location = await stockLocationService.retrieve(c.req.param("id"));
    if (!stock_location) {
      return c.json({ error: "NOT_FOUND", message: "Stock location not found" }, 404);
    }
    return c.json({ stock_location });
  });

  router.post("/", requirePermission(rbac, "inventory:write"), async (c) => {
    try {
      const body = await c.req.json();
      const stock_location = await stockLocationService.create(body);
      return c.json({ stock_location }, 201);
    } catch (err) {
      if (err instanceof ZodError) {
        return c.json({ error: "VALIDATION_ERROR", issues: err.issues }, 400);
      }
      throw err;
    }
  });

  router.patch("/:id", requirePermission(rbac, "inventory:write"), async (c) => {
    try {
      const body = await c.req.json();
      const stock_location = await stockLocationService.update(c.req.param("id"), body);
      if (!stock_location) {
        return c.json({ error: "NOT_FOUND", message: "Stock location not found" }, 404);
      }
      return c.json({ stock_location });
    } catch (err) {
      if (err instanceof ZodError) {
        return c.json({ error: "VALIDATION_ERROR", issues: err.issues }, 400);
      }
      throw err;
    }
  });

  router.post(
    "/:id/sales-channels",
    requirePermission(rbac, "inventory:write"),
    async (c) => {
      try {
        const locationId = c.req.param("id");
        const location = await stockLocationService.retrieve(locationId);
        if (!location) {
          return c.json({ error: "NOT_FOUND", message: "Stock location not found" }, 404);
        }
        const body = batchSalesChannelsSchema.parse(await c.req.json());
        for (const entry of body.add) {
          const scId = typeof entry === "string" ? entry : entry.salesChannelId;
          const metadata =
            typeof entry === "object" && entry.priority !== undefined
              ? { priority: entry.priority }
              : undefined;
          await linkRegistry.createLink(
            salesChannelStockLocationLink,
            scId,
            locationId,
            metadata,
          );
        }
        for (const scId of body.remove) {
          await linkRegistry.dismissLink(salesChannelStockLocationLink, scId, locationId);
        }
        return c.json({
          stock_location: location,
          added: body.add.length,
          removed: body.remove.length,
        });
      } catch (err) {
        if (err instanceof ZodError) {
          return c.json({ error: "VALIDATION_ERROR", issues: err.issues }, 400);
        }
        throw err;
      }
    },
  );

  router.delete("/:id", requirePermission(rbac, "inventory:write"), async (c) => {
    const deleted = await stockLocationService.delete(c.req.param("id"));
    if (!deleted) {
      return c.json({ error: "NOT_FOUND", message: "Stock location not found" }, 404);
    }
    return c.json({ id: c.req.param("id"), deleted: true });
  });

  return router;
}
