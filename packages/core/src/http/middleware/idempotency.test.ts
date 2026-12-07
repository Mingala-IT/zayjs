import type { IdempotencyRepository } from "@zay/db";
import type { IdempotencyRecordDTO } from "@zay/types";
import { type Context, Hono } from "hono";
import { describe, expect, it, vi } from "vitest";
import { createIdempotencyMiddleware } from "./idempotency.js";

const STUB_IDEMPOTENCY_RECORD: IdempotencyRecordDTO = {
  key: "idem_stub",
  method: "POST",
  path: "/orders",
  requestHash: "hash_stub",
  status: "in_progress",
  responseStatus: null,
  responseBody: null,
  createdAt: new Date(0).toISOString(),
  expiresAt: new Date(60_000).toISOString(),
};

function makeRepo(overrides: Partial<IdempotencyRepository> = {}): IdempotencyRepository {
  return {
    acquire: vi.fn().mockResolvedValue({ state: "acquired" }),
    complete: vi.fn().mockResolvedValue(undefined),
    release: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

function buildApp(
  repo: IdempotencyRepository,
  handler?: (c: Context) => Promise<Response> | Response,
) {
  const app = new Hono();
  app.use("*", createIdempotencyMiddleware(repo));
  app.get("/items", (c) => c.json({ ok: true }));
  app.post("/orders", (c) => (handler ? handler(c) : c.json({ created: true }, 201)));
  return app;
}

describe("createIdempotencyMiddleware", () => {
  it("bypasses GET requests and mutating requests without Idempotency-Key header", async () => {
    const repo = makeRepo();
    const app = buildApp(repo);

    const getRes = await app.request("/items", {
      method: "GET",
      headers: { "idempotency-key": "k1" },
    });
    expect(getRes.status).toBe(200);

    const postRes = await app.request("/orders", { method: "POST", body: "{}" });
    expect(postRes.status).toBe(201);
    expect(repo.acquire).not.toHaveBeenCalled();
  });

  it("rejects Idempotency-Key longer than 255 characters with 400", async () => {
    const repo = makeRepo();
    const app = buildApp(repo);

    const res = await app.request("/orders", {
      method: "POST",
      headers: { "idempotency-key": "x".repeat(256) },
      body: "{}",
    });

    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toMatchObject({
      error: { code: "INVALID_IDEMPOTENCY_KEY" },
    });
    expect(repo.acquire).not.toHaveBeenCalled();
  });

  it("returns 409 on payload mismatch or concurrent in-progress request", async () => {
    const repoMismatch = makeRepo({
      acquire: vi.fn().mockResolvedValue({ state: "mismatch", record: STUB_IDEMPOTENCY_RECORD }),
    });
    const resMismatch = await buildApp(repoMismatch).request("/orders", {
      method: "POST",
      headers: { "idempotency-key": "k_mismatch" },
      body: JSON.stringify({ amount: 100 }),
    });
    expect(resMismatch.status).toBe(409);
    await expect(resMismatch.json()).resolves.toMatchObject({
      error: { code: "IDEMPOTENCY_KEY_MISMATCH" },
    });

    const repoInFlight = makeRepo({
      acquire: vi.fn().mockResolvedValue({ state: "in_progress", record: STUB_IDEMPOTENCY_RECORD }),
    });
    const resInFlight = await buildApp(repoInFlight).request("/orders", {
      method: "POST",
      headers: { "idempotency-key": "k_inflight" },
      body: "{}",
    });
    expect(resInFlight.status).toBe(409);
    await expect(resInFlight.json()).resolves.toMatchObject({
      error: { code: "IDEMPOTENCY_IN_PROGRESS" },
    });
  });

  it("replays stored response with X-Idempotency-Replayed header without re-running handler", async () => {
    const handler = vi.fn(() => new Response("should not run"));
    const repo = makeRepo({
      acquire: vi.fn().mockResolvedValue({
        state: "replay",
        record: {
          responseStatus: 201,
          responseBody: { orderId: "ord_123" },
        },
      }),
    });
    const app = buildApp(repo, handler);

    const res = await app.request("/orders", {
      method: "POST",
      headers: { "idempotency-key": "k_replay" },
      body: "{}",
    });

    expect(res.status).toBe(201);
    expect(res.headers.get("X-Idempotency-Replayed")).toBe("true");
    await expect(res.json()).resolves.toEqual({ orderId: "ord_123" });
    expect(handler).not.toHaveBeenCalled();
  });

  it("completes idempotency key on 2xx/4xx and releases key on 5xx or thrown error", async () => {
    const okRepo = makeRepo();
    const okApp = buildApp(okRepo, (c) => c.json({ id: "ord_1" }, 201));
    await okApp.request("/orders", {
      method: "POST",
      headers: { "idempotency-key": "k_ok" },
      body: "{}",
    });
    expect(okRepo.complete).toHaveBeenCalledWith("k_ok", 201, { id: "ord_1" });
    expect(okRepo.release).not.toHaveBeenCalled();

    const failRepo = makeRepo();
    const failApp = buildApp(failRepo, (c) => c.json({ error: "boom" }, 500));
    await failApp.request("/orders", {
      method: "POST",
      headers: { "idempotency-key": "k_500" },
      body: "{}",
    });
    expect(failRepo.release).toHaveBeenCalledWith("k_500");
    expect(failRepo.complete).not.toHaveBeenCalled();
  });
});
