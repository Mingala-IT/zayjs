import type { CreateFulfillmentRecordInput, FulfillmentRepository, LinkRegistry } from "@zay/db";
import type { EventBusLike, FulfillmentDTO, ProviderRegistryLike } from "@zay/types";
import type { InventoryService } from "../inventory/service.js";

export class FulfillmentService {
  constructor(
    private readonly repo: FulfillmentRepository,
    private readonly providers: ProviderRegistryLike,
    private readonly events?: EventBusLike,
    private readonly inventoryService?: InventoryService,
    private readonly linkRegistry?: LinkRegistry,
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

    const alreadyShipped =
      existing.status === "shipped" || existing.status === "delivered";
    const updated = alreadyShipped
      ? existing
      : await this.repo.markShipped(id, trackingNumber);

    if (!alreadyShipped && updated && this.inventoryService && this.linkRegistry) {
      await this.decrementInventoryForShipment(updated);
    }

    if (!alreadyShipped && updated) {
      await this.events?.emit("fulfillment.shipped", {
        shipmentId: updated.id,
        orderId: orderId ?? "",
        trackingNumber: updated.trackingNumber,
      });
    }
    return updated;
  }

  private async decrementInventoryForShipment(
    fulfillment: FulfillmentDTO,
  ): Promise<void> {
    if (!this.inventoryService || !this.linkRegistry) return;

    const variantIds = Array.from(
      new Set(
        fulfillment.items
          .map((i) => i.variantId)
          .filter((v): v is string => Boolean(v)),
      ),
    );
    const variantInvMap =
      variantIds.length > 0
        ? (
            await this.linkRegistry.findLinkedIds(
              "product_variant",
              "inventory_item",
              variantIds,
            )
          ).map
        : new Map<string, string[]>();

    for (const item of fulfillment.items) {
      let remaining = item.quantity;
      const lineReservations = await this.inventoryService.listReservations({
        lineItemId: item.orderItemId,
      });

      const preferredReservations = fulfillment.locationId
        ? [
            ...lineReservations.filter(
              (r) => r.locationId === fulfillment.locationId,
            ),
            ...lineReservations.filter(
              (r) => r.locationId !== fulfillment.locationId,
            ),
          ]
        : lineReservations;

      for (const res of preferredReservations) {
        if (remaining <= 0) break;
        const take = Math.min(res.quantity, remaining);
        await this.inventoryService.commitShipmentStock({
          inventoryItemId: res.inventoryItemId,
          locationId: res.locationId,
          lineItemId: item.orderItemId,
          quantity: take,
        });
        remaining -= take;
      }

      if (remaining > 0 && item.variantId && fulfillment.locationId) {
        const invItemId = variantInvMap.get(item.variantId)?.[0];
        if (invItemId) {
          await this.inventoryService.commitShipmentStock({
            inventoryItemId: invItemId,
            locationId: fulfillment.locationId,
            lineItemId: item.orderItemId,
            quantity: remaining,
          });
        }
      }
    }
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
