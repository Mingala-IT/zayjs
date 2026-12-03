import { createHmac, timingSafeEqual } from "node:crypto";
import type { OutboxRepository, WebhookRepository } from "@zay/db";
import type { ZayEventMap } from "@zay/types";
import { InMemoryEventBus } from "./event-bus.js";

export type WebhookFetchFn = (
  url: string,
  init: {
    method: "POST";
    headers: Record<string, string>;
    body: string;
    signal?: AbortSignal;
  },
) => Promise<{ ok: boolean; status: number }>;

export interface DurableEventBusOptions {
  outboxRepo: OutboxRepository;
  webhookRepo: WebhookRepository;
  fetcher?: WebhookFetchFn;
  pollIntervalMs?: number;
  deliveryTimeoutMs?: number;
}

export function signWebhookPayload(
  secret: string,
  timestamp: string,
  rawBody: string,
): string {
  const digest = createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");
  return `t=${timestamp},v1=${digest}`;
}

export function verifyWebhookSignature(
  secret: string,
  signatureHeader: string,
  rawBody: string,
): boolean {
  const parts = Object.fromEntries(
    signatureHeader
      .split(",")
      .map((pair) => pair.trim().split("="))
      .filter((entry): entry is [string, string] => entry.length === 2),
  );
  const timestamp = parts["t"];
  const provided = parts["v1"];
  if (!timestamp || !provided) return false;

  const expected = createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");

  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Durable Event Bus extending InMemoryEventBus:
 * - Delivers synchronously to in-process subscribers for zero regression.
 * - Persists domain events into `event_outbox` for at-least-once delivery.
 * - Signs outbound webhooks with HMAC-SHA256 (`X-Zay-Signature`) and retries with exponential backoff.
 */
export class DurableEventBus extends InMemoryEventBus {
  private readonly outboxRepo: OutboxRepository;
  private readonly webhookRepo: WebhookRepository;
  private readonly fetcher: WebhookFetchFn;
  private readonly pollIntervalMs: number;
  private readonly deliveryTimeoutMs: number;
  private timer: ReturnType<typeof setInterval> | null = null;
  private flushing = false;

  constructor(options: DurableEventBusOptions) {
    super();
    this.outboxRepo = options.outboxRepo;
    this.webhookRepo = options.webhookRepo;
    this.fetcher =
      options.fetcher ??
      (async (url, init) => {
        const res = await fetch(url, init);
        return { ok: res.ok, status: res.status };
      });
    this.pollIntervalMs = options.pollIntervalMs ?? 5_000;
    this.deliveryTimeoutMs = options.deliveryTimeoutMs ?? 10_000;
  }

  override async emit<K extends keyof ZayEventMap>(
    event: K,
    payload: ZayEventMap[K],
  ): Promise<void> {
    await super.emit(event, payload);

    const eventName = String(event);
    if (eventName === "kernel.booted") return;

    await this.outboxRepo.enqueue(eventName, payload).catch((err) => {
      console.error(`[zay:outbox] Failed to enqueue "${eventName}":`, err);
    });
  }

  async flush(
    limit = 25,
  ): Promise<{ processed: number; delivered: number; failed: number }> {
    if (this.flushing) {
      return { processed: 0, delivered: 0, failed: 0 };
    }
    this.flushing = true;
    let processed = 0;
    let delivered = 0;
    let failed = 0;

    try {
      const due = await this.outboxRepo.claimDue(limit);
      for (const item of due) {
        processed += 1;
        const endpoints = await this.webhookRepo.listActiveForEvent(item.eventName);
        if (endpoints.length === 0) {
          await this.outboxRepo.markDelivered(item.id);
          delivered += 1;
          continue;
        }

        const timestamp = String(Math.floor(Date.now() / 1000));
        const rawBody = JSON.stringify({
          id: item.id,
          event: item.eventName,
          createdAt: item.createdAt,
          data: item.payload,
        });

        const errors: string[] = [];
        for (const hook of endpoints) {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), this.deliveryTimeoutMs);
          try {
            const signature = signWebhookPayload(hook.secret, timestamp, rawBody);
            const res = await this.fetcher(hook.url, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Zay-Event": item.eventName,
                "X-Zay-Delivery-Id": item.id,
                "X-Zay-Signature": signature,
              },
              body: rawBody,
              signal: controller.signal,
            });
            if (!res.ok) {
              errors.push(`${hook.url} returned HTTP ${res.status}`);
            }
          } catch (err) {
            errors.push(
              `${hook.url}: ${err instanceof Error ? err.message : String(err)}`,
            );
          } finally {
            clearTimeout(timeout);
          }
        }

        if (errors.length === 0) {
          await this.outboxRepo.markDelivered(item.id);
          delivered += 1;
        } else {
          await this.outboxRepo.markRetryOrFailed(
            item.id,
            item.attempts + 1,
            errors.join("; "),
          );
          failed += 1;
        }
      }
    } finally {
      this.flushing = false;
    }

    return { processed, delivered, failed };
  }

  startPoller(): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.flush().catch((err) => {
        console.error("[zay:outbox] Poller flush error:", err);
      });
    }, this.pollIntervalMs);
    if (typeof this.timer.unref === "function") {
      this.timer.unref();
    }
  }

  stopPoller(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
