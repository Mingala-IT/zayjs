import { Hono } from "hono";
import { ZodError } from "zod";
import type { RbacServiceLike } from "@zay/types";
import { requirePermission, type ZayHonoEnv } from "../../rbac/middleware.js";
import type { PromotionService } from "./service.js";

export function createPromotionAdminRouter(
  promotionService: PromotionService,
  rbac: RbacServiceLike,
): Hono<ZayHonoEnv> {
  const router = new Hono<ZayHonoEnv>();

  router.get("/", requirePermission(rbac, "products:read"), async (c) => {
    const promotions = await promotionService.list();
    return c.json({ promotions, count: promotions.length });
  });

  router.get("/:id", requirePermission(rbac, "products:read"), async (c) => {
    const promotion = await promotionService.retrieve(c.req.param("id"));
    if (!promotion) {
      return c.json({ error: "NOT_FOUND", message: "Promotion not found" }, 404);
    }
    return c.json({ promotion });
  });

  router.post("/", requirePermission(rbac, "products:write"), async (c) => {
    try {
      const body = await c.req.json();
      const promotion = await promotionService.create(body);
      return c.json({ promotion }, 201);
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
      const promotion = await promotionService.update(c.req.param("id"), body);
      if (!promotion) {
        return c.json({ error: "NOT_FOUND", message: "Promotion not found" }, 404);
      }
      return c.json({ promotion });
    } catch (err) {
      if (err instanceof ZodError) {
        return c.json({ error: "VALIDATION_ERROR", issues: err.issues }, 400);
      }
      throw err;
    }
  });

  router.delete("/:id", requirePermission(rbac, "products:write"), async (c) => {
    const deleted = await promotionService.delete(c.req.param("id"));
    if (!deleted) {
      return c.json({ error: "NOT_FOUND", message: "Promotion not found" }, 404);
    }
    return c.json({ id: c.req.param("id"), deleted: true });
  });

  return router;
}
