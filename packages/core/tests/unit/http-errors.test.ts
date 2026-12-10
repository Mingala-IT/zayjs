import {
  ForeignKeyViolationError,
  InsufficientInventoryError,
  UniqueConstraintViolationError,
} from "@zay/db";
import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { handleKernelError, ZayHttpError } from "#http/utils";

type ErrorBody = {
  error: { code: string; message: string; details: unknown };
};

function createApp() {
  const app = new Hono();
  app.onError(handleKernelError);

  app.get("/unique", () => {
    throw new UniqueConstraintViolationError("duplicate key value violates unique constraint", {
      constraint: "promotion_code_unique",
      table: "promotion",
    });
  });

  app.get("/foreign-key", () => {
    throw new ForeignKeyViolationError("insert or update violates foreign key constraint", {
      constraint: "product_variant_product_id_fk",
      table: "product_variant",
    });
  });

  app.get("/inventory", () => {
    throw new InsufficientInventoryError({
      inventoryItemId: "iitem_1",
      locationId: "sloc_1",
      available: 1,
      requested: 3,
    });
  });

  app.get("/http-error", () => {
    throw new ZayHttpError(404, "ITEM_NOT_FOUND", "Item not found.");
  });

  app.get("/crash", () => {
    throw new Error('relation "inventory_item" does not exist');
  });

  return app;
}

async function get(path: string) {
  const response = await createApp().request(path);
  const body = (await response.json()) as ErrorBody;
  return { status: response.status, body };
}

describe("handleKernelError persistence mapping", () => {
  it("maps unique constraint violations to 409 CONFLICT", async () => {
    const { status, body } = await get("/unique");

    expect(status).toBe(409);
    expect(body.error.code).toBe("CONFLICT");
    expect(body.error.message).toBe("A record with the same unique value already exists.");
    expect(body.error.message).not.toContain("promotion");
  });

  it("maps foreign key violations to 422 INVALID_REFERENCE", async () => {
    const { status, body } = await get("/foreign-key");

    expect(status).toBe(422);
    expect(body.error.code).toBe("INVALID_REFERENCE");
    expect(body.error.message).toBe("A referenced record does not exist or is still in use.");
  });

  it("keeps the domain-specific insufficient inventory response", async () => {
    const { status, body } = await get("/inventory");

    expect(status).toBe(409);
    expect(body.error.code).toBe("INSUFFICIENT_INVENTORY");
    expect(body.error.details).toEqual({ available: 1, requested: 3 });
  });

  it("still honours ZayHttpError status and code", async () => {
    const { status, body } = await get("/http-error");

    expect(status).toBe(404);
    expect(body.error.code).toBe("ITEM_NOT_FOUND");
    expect(body.error.message).toBe("Item not found.");
  });

  it("hides technical driver text behind a 500 internal error", async () => {
    const { status, body } = await get("/crash");

    expect(status).toBe(500);
    expect(body.error.code).toBe("INTERNAL_ERROR");
    expect(body.error.message).toBe("An unexpected error occurred.");
  });
});
