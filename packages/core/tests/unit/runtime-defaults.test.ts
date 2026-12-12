import { afterEach, describe, expect, it, vi } from "vitest";
import { LocalOutboxQueue } from "#events/local-outbox-queue";
import { InMemoryCacheStore } from "#http/cache";

function flushMicrotasks(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

describe("InMemoryCacheStore", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("sweeps expired entries before evicting live entries at capacity", async () => {
    vi.useFakeTimers();
    const cache = new InMemoryCacheStore({ maxEntries: 2 });

    await cache.set("expired", "old", 100);
    await cache.set("live", "keep", 10_000);

    vi.advanceTimersByTime(200);

    await cache.set("fresh", "new", 10_000);

    expect(await cache.get("expired")).toBeNull();
    expect(await cache.get("live")).toBe("keep");
    expect(await cache.get("fresh")).toBe("new");
  });

  it("evicts the oldest live entry when maxEntries is reached", async () => {
    const cache = new InMemoryCacheStore({ maxEntries: 2 });

    await cache.set("first", 1, 60_000);
    await cache.set("second", 2, 60_000);
    await cache.set("third", 3, 60_000);

    expect(await cache.get("first")).toBeNull();
    expect(await cache.get("second")).toBe(2);
    expect(await cache.get("third")).toBe(3);
  });

  it("updates an existing key without evicting other entries", async () => {
    const cache = new InMemoryCacheStore({ maxEntries: 2 });

    await cache.set("first", 1, 60_000);
    await cache.set("second", 2, 60_000);
    await cache.set("first", 10, 60_000);

    expect(await cache.get("first")).toBe(10);
    expect(await cache.get("second")).toBe(2);
  });
});

describe("LocalOutboxQueue", () => {
  it("caps failedJobs at maxFailedJobs by evicting the oldest dead-letter entry", async () => {
    const queue = new LocalOutboxQueue({ maxFailedJobs: 2 });
    queue.startWorker(async () => {
      throw new Error("delivery failed");
    });

    await queue.enqueue({
      eventId: "evt_1",
      eventName: "order.placed",
      payload: {},
      createdAt: "2026-01-01T00:00:00.000Z",
    });
    await queue.enqueue({
      eventId: "evt_2",
      eventName: "order.placed",
      payload: {},
      createdAt: "2026-01-01T00:00:01.000Z",
    });
    await queue.enqueue({
      eventId: "evt_3",
      eventName: "order.placed",
      payload: {},
      createdAt: "2026-01-01T00:00:02.000Z",
    });
    await flushMicrotasks();

    const failed = await queue.listFailed();
    expect(failed.map((job) => job.jobId)).toEqual(["evt_2", "evt_3"]);
    expect(failed[0]?.failedReason).toBe("delivery failed");
    await queue.close();
  });

  it("guards listFailed against NaN and fractional limits", async () => {
    const queue = new LocalOutboxQueue({ maxFailedJobs: 5 });
    queue.startWorker(async () => {
      throw "boom";
    });

    await queue.enqueue({
      eventId: "evt_a",
      eventName: "order.placed",
      payload: {},
      createdAt: "2026-01-01T00:00:00.000Z",
    });
    await queue.enqueue({
      eventId: "evt_b",
      eventName: "order.placed",
      payload: {},
      createdAt: "2026-01-01T00:00:01.000Z",
    });
    await flushMicrotasks();

    const nanResult = await queue.listFailed(Number.NaN);
    expect(nanResult).toHaveLength(2);
    expect(nanResult[0]?.failedReason).toBeTruthy();

    const fractionalResult = await queue.listFailed(1.9);
    expect(fractionalResult).toHaveLength(1);
    await queue.close();
  });
});
