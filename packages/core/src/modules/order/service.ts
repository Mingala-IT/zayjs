import type {
  AddOrderEventInput,
  CreateOrderSnapshotInput,
  OrderListFilters,
  OrderRepository,
} from "@zay/db/internal";
import type {
  EventBusLike,
  OrderDTO,
  OrderEventDTO,
  OrderFulfillmentStatus,
  OrderReturnDTO,
  OrderStatus,
  PaymentCollectionStatus,
} from "@zay/types";
import { formatOrderNumber } from "@zay/utils";
import { logNonCriticalError } from "#kernel/logger";

export class OrderService {
  constructor(
    private readonly repo: OrderRepository,
    private readonly events?: EventBusLike,
  ) {}

  list(): Promise<OrderDTO[]> {
    return this.repo.list();
  }

  listPaginated(
    filters?: OrderListFilters,
  ): Promise<{ orders: OrderDTO[]; count: number; limit: number; offset: number }> {
    return this.repo.listPaginated(filters);
  }

  retrieve(id: string): Promise<OrderDTO | null> {
    return this.repo.findById(id);
  }

  findByIds(ids: string[]): Promise<OrderDTO[]> {
    return this.repo.findByIds(ids);
  }

  async create(input: CreateOrderSnapshotInput): Promise<OrderDTO> {
    const order = await this.repo.create(input);
    await this.repo
      .addEvent(order.id, {
        type: "order.placed",
        actor: input.email ?? null,
        message: `Order ${formatOrderNumber(order.displayId)} placed`,
        metadata: { total: order.total, currencyCode: order.currencyCode },
      })
      .catch((err) => logNonCriticalError("order:service", err));
    return order;
  }

  updateStatuses(
    id: string,
    patch: {
      status?: OrderStatus;
      paymentStatus?: PaymentCollectionStatus;
      fulfillmentStatus?: OrderFulfillmentStatus;
    },
  ): Promise<OrderDTO | null> {
    return this.repo.updateStatuses(id, patch);
  }

  incrementFulfilledQuantities(
    orderId: string,
    updates: Array<{ orderItemId: string; quantity: number }>,
  ): Promise<OrderDTO | null> {
    return this.repo.incrementFulfilledQuantities(orderId, updates);
  }

  decrementFulfilledQuantities(
    orderId: string,
    updates: Array<{ orderItemId: string; quantity: number }>,
  ): Promise<OrderDTO | null> {
    return this.repo.decrementFulfilledQuantities(orderId, updates);
  }

  async createReturn(
    orderId: string,
    input: { items: Array<{ orderItemId: string; quantity: number }>; reason?: string },
    actor?: string | null,
  ): Promise<OrderReturnDTO> {
    const order = await this.repo.findById(orderId);
    if (!order) throw new Error(`Order "${orderId}" not found`);

    let refundAmount = 0;
    for (const reqItem of input.items) {
      const line = order.items.find((i) => i.id === reqItem.orderItemId);
      if (!line) throw new Error(`Order item "${reqItem.orderItemId}" not found`);
      refundAmount += line.unitPrice * reqItem.quantity;
    }

    const orderReturn = await this.repo.createReturn(orderId, {
      items: input.items,
      refundAmount,
      reason: input.reason,
    });

    await this.repo
      .addEvent(orderId, {
        type: "order.return_requested",
        actor: actor ?? null,
        message: input.reason ? `Return requested: ${input.reason}` : "Return requested",
        metadata: { returnId: orderReturn.id, refundAmount },
      })
      .catch((err) => logNonCriticalError("order:service", err));

    return orderReturn;
  }

  cancelReturn(orderId: string, returnId: string): Promise<boolean> {
    return this.repo.cancelReturn(orderId, returnId);
  }

  async cancel(orderId: string, reason?: string, actor?: string | null): Promise<OrderDTO | null> {
    const updated = await this.repo.updateStatuses(orderId, {
      status: "canceled",
      fulfillmentStatus: "canceled",
    });
    if (updated) {
      await this.repo
        .addEvent(orderId, {
          type: "order.canceled",
          actor: actor ?? null,
          message: reason ? `Order canceled: ${reason}` : "Order canceled",
          metadata: reason ? { reason } : undefined,
        })
        .catch((err) => logNonCriticalError("order:service", err));
      await this.events?.emit("order.canceled", { orderId, reason });
    }
    return updated;
  }

  addEvent(orderId: string, input: AddOrderEventInput): Promise<OrderEventDTO> {
    return this.repo.addEvent(orderId, input);
  }

  listEvents(orderId: string): Promise<OrderEventDTO[]> {
    return this.repo.listEvents(orderId);
  }

  async addNote(orderId: string, message: string, actor?: string | null): Promise<OrderEventDTO> {
    const order = await this.repo.findById(orderId);
    if (!order) throw new Error(`Order "${orderId}" not found`);
    const event = await this.repo.addEvent(orderId, {
      type: "order.note",
      actor: actor ?? null,
      message,
    });
    await this.events?.emit("order.note_added", {
      orderId,
      eventId: event.id,
      actor: actor ?? null,
    });
    return event;
  }

  hardDelete(id: string): Promise<boolean> {
    return this.repo.hardDelete(id);
  }
}
