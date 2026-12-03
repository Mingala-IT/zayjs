import { Hono } from "hono";
import type { RbacServiceLike } from "@zay/types";
import { parseJsonBody, ZayHttpError } from "../../http/utils.js";
import { requirePermission, type ZayHonoEnv } from "../../rbac/middleware.js";
import type { TaxService } from "./service.js";

export function createTaxAdminRouter(
  taxService: TaxService,
  rbac: RbacServiceLike,
): Hono<ZayHonoEnv> {
  const router = new Hono<ZayHonoEnv>();

  router.get("/", requirePermission(rbac, "settings:read"), async (c) => {
    const tax_regions = await taxService.listRegions();
    return c.json({ tax_regions, count: tax_regions.length });
  });

  router.get("/:id", requirePermission(rbac, "settings:read"), async (c) => {
    const tax_region = await taxService.retrieveRegion(c.req.param("id"));
    if (!tax_region) throw new ZayHttpError(404, "NOT_FOUND", "Tax region not found");
    return c.json({ tax_region });
  });

  router.post("/", requirePermission(rbac, "settings:manage"), async (c) => {
    const body = await parseJsonBody<Parameters<TaxService["createRegion"]>[0]>(c);
    const tax_region = await taxService.createRegion(body);
    return c.json({ tax_region }, 201);
  });

  router.patch("/:id", requirePermission(rbac, "settings:manage"), async (c) => {
    const body = await parseJsonBody<Parameters<TaxService["updateRegion"]>[1]>(c);
    const tax_region = await taxService.updateRegion(c.req.param("id"), body);
    if (!tax_region) throw new ZayHttpError(404, "NOT_FOUND", "Tax region not found");
    return c.json({ tax_region });
  });

  router.delete("/:id", requirePermission(rbac, "settings:manage"), async (c) => {
    const id = c.req.param("id");
    const deleted = await taxService.deleteRegion(id);
    if (!deleted) throw new ZayHttpError(404, "NOT_FOUND", "Tax region not found");
    return c.json({ id, deleted: true });
  });

  router.post("/:id/rates", requirePermission(rbac, "settings:manage"), async (c) => {
    const body = await parseJsonBody<Parameters<TaxService["createRate"]>[1]>(c);
    try {
      const tax_rate = await taxService.createRate(c.req.param("id"), body);
      return c.json({ tax_rate }, 201);
    } catch (err) {
      if (err instanceof Error && err.name === "ZodError") throw err;
      throw new ZayHttpError(
        404,
        "NOT_FOUND",
        err instanceof Error ? err.message : String(err),
      );
    }
  });

  router.patch(
    "/:id/rates/:rateId",
    requirePermission(rbac, "settings:manage"),
    async (c) => {
      const body = await parseJsonBody<Parameters<TaxService["updateRate"]>[1]>(c);
      const tax_rate = await taxService.updateRate(c.req.param("rateId"), body);
      if (!tax_rate) throw new ZayHttpError(404, "NOT_FOUND", "Tax rate not found");
      return c.json({ tax_rate });
    },
  );

  router.delete(
    "/:id/rates/:rateId",
    requirePermission(rbac, "settings:manage"),
    async (c) => {
      const rateId = c.req.param("rateId");
      const deleted = await taxService.deleteRate(rateId);
      if (!deleted) throw new ZayHttpError(404, "NOT_FOUND", "Tax rate not found");
      return c.json({ id: rateId, deleted: true });
    },
  );

  return router;
}
