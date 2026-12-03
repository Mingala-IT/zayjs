import { Hono } from "hono";
import { z, ZodError } from "zod";
import { productSalesChannelLink, type LinkRegistry } from "@zay/db";
import type { RbacServiceLike } from "@zay/types";
import { requirePermission, type ZayHonoEnv } from "../../rbac/middleware.js";
import type { SalesChannelService } from "./service.js";

const batchProductsSchema = z.object({
  add: z.array(z.string().min(1)).optional().default([]),
  remove: z.array(z.string().min(1)).optional().default([]),
});

export function createSalesChannelAdminRouter(
  salesChannelService: SalesChannelService,
  linkRegistry: LinkRegistry,
  rbac: RbacServiceLike,
): Hono<ZayHonoEnv> {
  const router = new Hono<ZayHonoEnv>();

  router.get("/", requirePermission(rbac, "products:read"), async (c) => {
    const sales_channels = await salesChannelService.list();
    return c.json({ sales_channels, count: sales_channels.length });
  });

  router.get("/:id", requirePermission(rbac, "products:read"), async (c) => {
    const sales_channel = await salesChannelService.retrieve(c.req.param("id"));
    if (!sales_channel) {
      return c.json({ error: "NOT_FOUND", message: "Sales channel not found" }, 404);
    }
    return c.json({ sales_channel });
  });

  router.post("/", requirePermission(rbac, "products:write"), async (c) => {
    try {
      const body = await c.req.json();
      const sales_channel = await salesChannelService.create(body);
      return c.json({ sales_channel }, 201);
    } catch (err) {
      if (err instanceof ZodError) {
        return c.json({ error: "VALIDATION_ERROR", issues: err.issues }, 400);
      }
      throw err;
    }
  });

  router.patch("/:id", requirePermission(rbac, "products:write"), async (c) => {
    try {
      const body = await c.req.json();
      const sales_channel = await salesChannelService.update(c.req.param("id"), body);
      if (!sales_channel) {
        return c.json({ error: "NOT_FOUND", message: "Sales channel not found" }, 404);
      }
      return c.json({ sales_channel });
    } catch (err) {
      if (err instanceof ZodError) {
        return c.json({ error: "VALIDATION_ERROR", issues: err.issues }, 400);
      }
      throw err;
    }
  });

  router.post("/:id/products", requirePermission(rbac, "products:write"), async (c) => {
    try {
      const channelId = c.req.param("id");
      const channel = await salesChannelService.retrieve(channelId);
      if (!channel) {
        return c.json({ error: "NOT_FOUND", message: "Sales channel not found" }, 404);
      }

      const body = batchProductsSchema.parse(await c.req.json());
      for (const productId of body.add) {
        await linkRegistry.createLink(productSalesChannelLink, productId, channelId);
      }
      for (const productId of body.remove) {
        await linkRegistry.dismissLink(productSalesChannelLink, productId, channelId);
      }

      return c.json({
        sales_channel: channel,
        added: body.add.length,
        removed: body.remove.length,
      });
    } catch (err) {
      if (err instanceof ZodError) {
        return c.json({ error: "VALIDATION_ERROR", issues: err.issues }, 400);
      }
      throw err;
    }
  });

  router.delete("/:id", requirePermission(rbac, "products:write"), async (c) => {
    const deleted = await salesChannelService.delete(c.req.param("id"));
    if (!deleted) {
      return c.json({ error: "NOT_FOUND", message: "Sales channel not found" }, 404);
    }
    return c.json({ id: c.req.param("id"), deleted: true });
  });

  return router;
}
