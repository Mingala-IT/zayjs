import { Hono } from "hono";
import { z, ZodError } from "zod";
import type { RbacServiceLike } from "@zay/types";
import { applyPagination, parsePagination } from "../../http/utils.js";
import { requirePermission, type ZayHonoEnv } from "../../rbac/middleware.js";
import type { CustomerService } from "./service.js";

const assignGroupCustomersSchema = z.object({
  add: z.array(z.string().min(1)).default([]),
});

export function createCustomerAdminRouter(
  customerService: CustomerService,
  rbac: RbacServiceLike,
): Hono<ZayHonoEnv> {
  const router = new Hono<ZayHonoEnv>();

  router.get("/", requirePermission(rbac, "customers:read"), async (c) => {
    const pagination = parsePagination(c);
    const items = await customerService.list();
    const page = applyPagination(
      items,
      pagination,
      (cus) => `${cus.email} ${cus.firstName ?? ""} ${cus.lastName ?? ""}`,
    );
    return c.json({
      customers: page.items,
      count: page.count,
      limit: page.limit,
      offset: page.offset,
    });
  });

  router.get("/groups", requirePermission(rbac, "customers:read"), async (c) => {
    const customer_groups = await customerService.listGroups();
    return c.json({ customer_groups, count: customer_groups.length });
  });

  router.post("/groups", requirePermission(rbac, "customers:write"), async (c) => {
    try {
      const body = await c.req.json();
      const customer_group = await customerService.createGroup(body);
      return c.json({ customer_group }, 201);
    } catch (err) {
      if (err instanceof ZodError) {
        return c.json({ error: "VALIDATION_ERROR", issues: err.issues }, 400);
      }
      throw err;
    }
  });

  router.post(
    "/groups/:groupId/customers",
    requirePermission(rbac, "customers:write"),
    async (c) => {
      const groupId = c.req.param("groupId");
      const { add } = assignGroupCustomersSchema.parse(await c.req.json());
      for (const cusId of add) {
        await customerService.addCustomerToGroup(cusId, groupId);
      }
      return c.json({ groupId, added: add.length });
    },
  );

  router.get("/:id", requirePermission(rbac, "customers:read"), async (c) => {
    const customer = await customerService.retrieve(c.req.param("id"));
    if (!customer) {
      return c.json({ error: "NOT_FOUND", message: "Customer not found" }, 404);
    }
    return c.json({ customer });
  });

  router.post("/", requirePermission(rbac, "customers:write"), async (c) => {
    try {
      const body = await c.req.json();
      const customer = await customerService.create(body);
      return c.json({ customer }, 201);
    } catch (err) {
      if (err instanceof ZodError) {
        return c.json({ error: "VALIDATION_ERROR", issues: err.issues }, 400);
      }
      throw err;
    }
  });

  router.patch("/:id", requirePermission(rbac, "customers:write"), async (c) => {
    try {
      const body = await c.req.json();
      const customer = await customerService.update(c.req.param("id"), body);
      if (!customer) {
        return c.json({ error: "NOT_FOUND", message: "Customer not found" }, 404);
      }
      return c.json({ customer });
    } catch (err) {
      if (err instanceof ZodError) {
        return c.json({ error: "VALIDATION_ERROR", issues: err.issues }, 400);
      }
      throw err;
    }
  });

  router.post("/:id/addresses", requirePermission(rbac, "customers:write"), async (c) => {
    try {
      const body = await c.req.json();
      const address = await customerService.addAddress(c.req.param("id"), body);
      return c.json({ address }, 201);
    } catch (err) {
      if (err instanceof ZodError) {
        return c.json({ error: "VALIDATION_ERROR", issues: err.issues }, 400);
      }
      throw err;
    }
  });

  router.delete("/:id", requirePermission(rbac, "customers:write"), async (c) => {
    const deleted = await customerService.delete(c.req.param("id"));
    if (!deleted) {
      return c.json({ error: "NOT_FOUND", message: "Customer not found" }, 404);
    }
    return c.json({ id: c.req.param("id"), deleted: true });
  });

  return router;
}

export function createCustomerStoreRouter(
  customerService: CustomerService,
): Hono<ZayHonoEnv> {
  const router = new Hono<ZayHonoEnv>();

  router.get("/me", async (c) => {
    const authUser = c.get("authUser");
    if (!authUser) {
      return c.json({ error: "UNAUTHORIZED", message: "Sign in required" }, 401);
    }
    const customer = await customerService.ensureCustomerForAuthUser(authUser);
    return c.json({ customer });
  });

  router.patch("/me", async (c) => {
    const authUser = c.get("authUser");
    if (!authUser) {
      return c.json({ error: "UNAUTHORIZED", message: "Sign in required" }, 401);
    }
    try {
      const customer = await customerService.ensureCustomerForAuthUser(authUser);
      const body = await c.req.json();
      const updated = await customerService.update(customer.id, body);
      return c.json({ customer: updated });
    } catch (err) {
      if (err instanceof ZodError) {
        return c.json({ error: "VALIDATION_ERROR", issues: err.issues }, 400);
      }
      throw err;
    }
  });

  router.post("/me/addresses", async (c) => {
    const authUser = c.get("authUser");
    if (!authUser) {
      return c.json({ error: "UNAUTHORIZED", message: "Sign in required" }, 401);
    }
    try {
      const customer = await customerService.ensureCustomerForAuthUser(authUser);
      const body = await c.req.json();
      const address = await customerService.addAddress(customer.id, body);
      return c.json({ address }, 201);
    } catch (err) {
      if (err instanceof ZodError) {
        return c.json({ error: "VALIDATION_ERROR", issues: err.issues }, 400);
      }
      throw err;
    }
  });

  router.patch("/me/addresses/:addressId", async (c) => {
    const authUser = c.get("authUser");
    if (!authUser) {
      return c.json({ error: "UNAUTHORIZED", message: "Sign in required" }, 401);
    }
    try {
      const customer = await customerService.ensureCustomerForAuthUser(authUser);
      const body = await c.req.json();
      const address = await customerService.updateAddress(
        customer.id,
        c.req.param("addressId"),
        body,
      );
      if (!address) {
        return c.json({ error: "NOT_FOUND", message: "Address not found" }, 404);
      }
      return c.json({ address });
    } catch (err) {
      if (err instanceof ZodError) {
        return c.json({ error: "VALIDATION_ERROR", issues: err.issues }, 400);
      }
      throw err;
    }
  });

  router.delete("/me/addresses/:addressId", async (c) => {
    const authUser = c.get("authUser");
    if (!authUser) {
      return c.json({ error: "UNAUTHORIZED", message: "Sign in required" }, 401);
    }
    const customer = await customerService.ensureCustomerForAuthUser(authUser);
    const deleted = await customerService.deleteAddress(
      customer.id,
      c.req.param("addressId"),
    );
    if (!deleted) {
      return c.json({ error: "NOT_FOUND", message: "Address not found" }, 404);
    }
    return c.json({ id: c.req.param("addressId"), deleted: true });
  });

  return router;
}
