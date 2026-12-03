import { Hono } from "hono";
import { ZodError } from "zod";
import type { RbacServiceLike } from "@zay/types";
import { requirePermission, type ZayHonoEnv } from "../../rbac/middleware.js";
import type { PricingService } from "./service.js";

export function createPriceListAdminRouter(
  pricingService: PricingService,
  rbac: RbacServiceLike,
): Hono<ZayHonoEnv> {
  const router = new Hono<ZayHonoEnv>();

  router.get("/", requirePermission(rbac, "products:read"), async (c) => {
    const price_lists = await pricingService.listPriceLists();
    return c.json({ price_lists, count: price_lists.length });
  });

  router.get("/:id", requirePermission(rbac, "products:read"), async (c) => {
    const price_list = await pricingService.retrievePriceList(c.req.param("id"));
    if (!price_list) {
      return c.json({ error: "NOT_FOUND", message: "Price list not found" }, 404);
    }
    return c.json({ price_list });
  });

  router.post("/", requirePermission(rbac, "products:write"), async (c) => {
    try {
      const body = await c.req.json();
      const price_list = await pricingService.createPriceList(body);
      return c.json({ price_list }, 201);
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
      const price_list = await pricingService.updatePriceList(c.req.param("id"), body);
      if (!price_list) {
        return c.json({ error: "NOT_FOUND", message: "Price list not found" }, 404);
      }
      return c.json({ price_list });
    } catch (err) {
      if (err instanceof ZodError) {
        return c.json({ error: "VALIDATION_ERROR", issues: err.issues }, 400);
      }
      throw err;
    }
  });

  router.post("/:id/prices", requirePermission(rbac, "products:write"), async (c) => {
    const body = (await c.req.json()) as {
      prices: Array<{ priceSetId: string; currencyCode: string; amount: number }>;
    };
    const price_list = await pricingService.addPricesToPriceList(
      c.req.param("id"),
      body.prices ?? [],
    );
    if (!price_list) {
      return c.json({ error: "NOT_FOUND", message: "Price list not found" }, 404);
    }
    return c.json({ price_list }, 201);
  });

  router.delete("/:id", requirePermission(rbac, "products:write"), async (c) => {
    const deleted = await pricingService.deletePriceList(c.req.param("id"));
    if (!deleted) {
      return c.json({ error: "NOT_FOUND", message: "Price list not found" }, 404);
    }
    return c.json({ id: c.req.param("id"), deleted: true });
  });

  return router;
}
