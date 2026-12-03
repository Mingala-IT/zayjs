import { Hono } from "hono";
import type { CampaignRepository } from "@zay/db";
import {
  createCampaignSchema,
  createPromotionRuleSchema,
  type RbacServiceLike,
} from "@zay/types";
import { parseJsonBody, ZayHttpError } from "../../http/utils.js";
import { requirePermission, type ZayHonoEnv } from "../../rbac/middleware.js";

export function createCampaignsAdminRouter(
  repo: CampaignRepository,
  rbac: RbacServiceLike,
): Hono<ZayHonoEnv> {
  const router = new Hono<ZayHonoEnv>();

  router.get("/", requirePermission(rbac, "products:read"), async (c) => {
    const campaigns = await repo.listCampaigns();
    return c.json({ campaigns, count: campaigns.length });
  });

  router.post("/", requirePermission(rbac, "products:write"), async (c) => {
    const body = await parseJsonBody(c, createCampaignSchema);
    const campaign = await repo.createCampaign(body);
    return c.json({ campaign }, 201);
  });

  router.delete("/:id", requirePermission(rbac, "products:write"), async (c) => {
    const id = c.req.param("id");
    const deleted = await repo.deleteCampaign(id);
    if (!deleted) throw new ZayHttpError(404, "NOT_FOUND", "Campaign not found");
    return c.json({ id, deleted: true });
  });

  return router;
}

export function createPromotionRulesAdminRouter(
  repo: CampaignRepository,
  rbac: RbacServiceLike,
): Hono<ZayHonoEnv> {
  const router = new Hono<ZayHonoEnv>();

  router.get("/:id/rules", requirePermission(rbac, "products:read"), async (c) => {
    const rules = await repo.listRules(c.req.param("id"));
    return c.json({ rules, count: rules.length });
  });

  router.post("/:id/rules", requirePermission(rbac, "products:write"), async (c) => {
    const body = await parseJsonBody(c, createPromotionRuleSchema);
    const rule = await repo.addRule(c.req.param("id"), body);
    return c.json({ rule }, 201);
  });

  router.delete(
    "/:id/rules/:ruleId",
    requirePermission(rbac, "products:write"),
    async (c) => {
      const ruleId = c.req.param("ruleId");
      const deleted = await repo.deleteRule(ruleId);
      if (!deleted) throw new ZayHttpError(404, "NOT_FOUND", "Rule not found");
      return c.json({ id: ruleId, deleted: true });
    },
  );

  return router;
}
