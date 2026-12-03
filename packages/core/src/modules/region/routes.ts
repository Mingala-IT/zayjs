import { Hono } from "hono";
import { ZodError } from "zod";
import type { RbacServiceLike } from "@zay/types";
import { requirePermission, type ZayHonoEnv } from "../../rbac/middleware.js";
import type { RegionService } from "./service.js";

export function createRegionAdminRouter(
  regionService: RegionService,
  rbac: RbacServiceLike,
): Hono<ZayHonoEnv> {
  const router = new Hono<ZayHonoEnv>();

  router.get("/", requirePermission(rbac, "settings:read"), async (c) => {
    const regions = await regionService.list();
    return c.json({ regions, count: regions.length });
  });

  router.get("/currencies", requirePermission(rbac, "settings:read"), async (c) => {
    const currencies = await regionService.listCurrencies();
    return c.json({ currencies, count: currencies.length });
  });

  router.get("/:id", requirePermission(rbac, "settings:read"), async (c) => {
    const region = await regionService.retrieve(c.req.param("id"));
    if (!region) {
      return c.json({ error: "NOT_FOUND", message: "Region not found" }, 404);
    }
    return c.json({ region });
  });

  router.post("/", requirePermission(rbac, "settings:manage"), async (c) => {
    try {
      const body = await c.req.json();
      const region = await regionService.create(body);
      return c.json({ region }, 201);
    } catch (err) {
      if (err instanceof ZodError) {
        return c.json({ error: "VALIDATION_ERROR", issues: err.issues }, 400);
      }
      throw err;
    }
  });

  router.patch("/:id", requirePermission(rbac, "settings:manage"), async (c) => {
    try {
      const body = await c.req.json();
      const region = await regionService.update(c.req.param("id"), body);
      if (!region) {
        return c.json({ error: "NOT_FOUND", message: "Region not found" }, 404);
      }
      return c.json({ region });
    } catch (err) {
      if (err instanceof ZodError) {
        return c.json({ error: "VALIDATION_ERROR", issues: err.issues }, 400);
      }
      throw err;
    }
  });

  router.delete("/:id", requirePermission(rbac, "settings:manage"), async (c) => {
    const deleted = await regionService.delete(c.req.param("id"));
    if (!deleted) {
      return c.json({ error: "NOT_FOUND", message: "Region not found" }, 404);
    }
    return c.json({ id: c.req.param("id"), deleted: true });
  });

  return router;
}

export function createRegionStoreRouter(
  regionService: RegionService,
): Hono<ZayHonoEnv> {
  const router = new Hono<ZayHonoEnv>();

  router.get("/", async (c) => {
    const regions = await regionService.list();
    return c.json({ regions, count: regions.length });
  });

  router.get("/:id", async (c) => {
    const region = await regionService.retrieve(c.req.param("id"));
    if (!region) {
      return c.json({ error: "NOT_FOUND", message: "Region not found" }, 404);
    }
    return c.json({ region });
  });

  return router;
}
