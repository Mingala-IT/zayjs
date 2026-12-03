import type { CreateFulfillmentRecordInput, FulfillmentRepository } from "@zay/db";
import type { EventBusLike, FulfillmentDTO, ProviderRegistryLike } from "@zay/types";

export class FulfillmentService {
  constructor(
    private readonly repo: FulfillmentRepository,
    private readonly providers: ProviderRegistryLike,
    private readonly events?: EventBusLike,
  ) {}

  findByIds(ids: string[]): Promise<FulfillmentDTO[]> {
    return this.repo.findByIds(ids);
  }

  retrieve(id: string): Promise<FulfillmentDTO | null> {
    return this.repo.findById(id);
  }

  async createShipment(
    input: Omit<CreateFulfillmentRecordInput, "externalShipmentId" | "trackingNumber"> & {
      orderId: string;
    },
  ): Promise<FulfillmentDTO> {
    const provider = this.providers.get("fulfillment", input.providerId);
    const shipment = await provider.createShipment({
      orderId: input.orderId,
      items: input.items.map((i) => ({
        sku: i.sku ?? i.orderItemId,
        quantity: i.quantity,
      })),
      destinationAddress: (input.shippingAddress ?? {}) as Record<string, unknown>,
    });

    return this.repo.create({
      providerId: provider.id,
      locationId: input.locationId ?? null,
      externalShipmentId: shipment.shipmentId,
      trackingNumber: shipment.trackingNumber ?? null,
      items: input.items,
      shippingAddress: input.shippingAddress ?? null,
    });
  }

  async markShipped(
    id: string,
    trackingNumber?: string,
    orderId?: string,
  ): Promise<FulfillmentDTO | null> {
    const existing = await this.repo.findById(id);
    if (!existing) return null;
    if (existing.status === "canceled") {
      throw new Error(`Fulfillment "${id}" is canceled and cannot be shipped`);
    }
    const updated = await this.repo.markShipped(id, trackingNumber);
    if (updated) {
      await this.events?.emit("fulfillment.shipped", {
        shipmentId: updated.id,
        orderId: orderId ?? "",
        trackingNumber: updated.trackingNumber,
      });
    }
    return updated;
  }

  async markDelivered(id: string, orderId?: string): Promise<FulfillmentDTO | null> {
    const existing = await this.repo.findById(id);
    if (!existing) return null;
    if (existing.status === "canceled") {
      throw new Error(`Fulfillment "${id}" is canceled and cannot be delivered`);
    }
    const updated = await this.repo.markDelivered(id);
    if (updated) {
      await this.events?.emit("fulfillment.delivered", {
        shipmentId: updated.id,
        orderId: orderId ?? "",
      });
    }
    return updated;
  }

  async cancelFulfillment(id: string, orderId?: string): Promise<FulfillmentDTO | null> {
    const existing = await this.repo.findById(id);
    if (!existing) return null;
    if (existing.status === "canceled") return existing;
    if (existing.externalShipmentId) {
      const provider = this.providers.get("fulfillment", existing.providerId);
      await provider.cancelShipment(existing.externalShipmentId).catch(() => {});
    }
    const canceled = await this.repo.cancel(id);
    if (canceled) {
      await this.events?.emit("fulfillment.canceled", {
        shipmentId: canceled.id,
        orderId: orderId ?? "",
      });
    }
    return canceled;
  }
}
