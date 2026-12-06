export interface ZayEventMap {
  "kernel.booted": { pluginCount: number; moduleCount?: number };
  "region.created": { regionId: string; currencyCode: string };
  "sales_channel.created": { salesChannelId: string; name: string };
  "product.created": { productId: string; handle: string };
  "product.updated": { productId: string };
  "product.deleted": { productId: string };
  "stock_location.created": { locationId: string; name: string };
  "inventory.reserved": { reservationId: string; inventoryItemId: string; quantity: number };
  "inventory.released": { reservationId: string };
  "customer.created": { customerId: string; email: string };
  "cart.updated": { cartId: string };
  "order.placed": { orderId: string; total?: number; currencyCode?: string };
  "order.payment_failed": { orderId: string; paymentId?: string; reason?: string };
  "order.canceled": { orderId: string; reason?: string };
  "order.refunded": { orderId: string; paymentId: string; amount: number };
  "order.exchange_created": { orderId: string; exchangeId: string; differenceAmount: number };
  "order.exchange_canceled": { orderId: string; exchangeId: string };
  "order.claim_created": { orderId: string; claimId: string; type: string; refundAmount: number };
  "order.claim_resolved": { orderId: string; claimId: string };
  "payment.captured": { paymentId: string; amount: number };
  "fulfillment.created": { shipmentId: string; orderId: string };
  "fulfillment.shipped": { shipmentId: string; orderId: string; trackingNumber?: string | null };
  "fulfillment.delivered": { shipmentId: string; orderId: string };
  "fulfillment.canceled": { shipmentId: string; orderId: string };
  "order.note_added": { orderId: string; eventId: string; actor?: string | null };
  [eventName: string]: unknown;
}

export type EventSubscriber<TPayload = unknown> = (
  payload: TPayload,
  meta: { event: string; timestamp: string },
) => Promise<void> | void;

export interface EventBusLike {
  subscribe<K extends keyof ZayEventMap>(
    event: K,
    handler: EventSubscriber<ZayEventMap[K]>,
  ): () => void;
  emit<K extends keyof ZayEventMap>(event: K, payload: ZayEventMap[K]): Promise<void>;
}

export interface CronJobInfo {
  name: string;
  expression: string;
  running: boolean;
  lastRunAt?: string;
}

export interface CronSchedulerLike {
  schedule(name: string, expression: string, handler: () => Promise<void> | void): void;
  unschedule?(name: string): boolean;
  list(): CronJobInfo[];
  trigger(name: string): Promise<void>;
  start(): void;
  stopAll(): void;
}
