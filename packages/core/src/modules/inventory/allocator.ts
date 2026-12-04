import type { LinkRegistry } from "@zay/db";
import type { CreateReservationInput } from "@zay/types";
import type { InventoryService } from "./service.js";
import type { StockLocationService } from "../stock-location/service.js";

export interface PrioritizedLocationsInput {
  salesChannelId?: string | null;
  linkRegistry: LinkRegistry;
  stockLocationService: StockLocationService;
}

/**
 * Returns candidate stock location IDs sorted by `SalesChannel <-> StockLocation`
 * priority metadata ascending (`priority ?? 100`), falling back to global stock locations
 * when the sales channel has no linked warehouses.
 */
export async function resolvePrioritizedLocationIds(
  input: PrioritizedLocationsInput,
): Promise<string[]> {
  if (input.salesChannelId) {
    const { recordsBySource } = await input.linkRegistry.findLinkedRecords(
      "sales_channel",
      "stock_location",
      [input.salesChannelId],
    );
    const linked = recordsBySource.get(input.salesChannelId) ?? [];
    if (linked.length > 0) {
      const sorted = [...linked].sort((a, b) => {
        const pa =
          typeof a.metadata?.priority === "number" ? a.metadata.priority : 100;
        const pb =
          typeof b.metadata?.priority === "number" ? b.metadata.priority : 100;
        if (pa !== pb) return pa - pb;
        return a.createdAt.getTime() - b.createdAt.getTime();
      });
      return sorted.map((rec) =>
        rec.leftId === input.salesChannelId ? rec.rightId : rec.leftId,
      );
    }
  }

  const allLocations = await input.stockLocationService.list();
  return allLocations.map((loc) => loc.id);
}

export interface AllocationLineRequest {
  variantId: string;
  quantity: number;
  lineItemId?: string | null;
  locationId?: string | null;
}

export interface PlanReservationsInput {
  items: AllocationLineRequest[];
  orderedLocationIds: string[];
  linkRegistry: LinkRegistry;
  inventoryService: InventoryService;
  explicitLocationId?: string | null;
  description?: string;
}

/**
 * Plans inventory reservations across prioritized warehouses:
 * 1. Uses the highest-priority candidate location with enough stock for the whole line.
 * 2. Splits across prioritized warehouses when combined stock fulfills the request.
 * 3. Falls back to the primary candidate location so `InventoryService.createReservation()`
 *    raises `InsufficientInventoryError` cleanly if stock is short.
 */
export async function planInventoryReservations(
  input: PlanReservationsInput,
): Promise<CreateReservationInput[]> {
  const variantIds = Array.from(new Set(input.items.map((i) => i.variantId)));
  if (variantIds.length === 0) return [];

  const { map: variantInvMap } = await input.linkRegistry.findLinkedIds(
    "product_variant",
    "inventory_item",
    variantIds,
  );

  const uniqueInvItemIds = Array.from(
    new Set(
      variantIds
        .map((vid) => variantInvMap.get(vid)?.[0])
        .filter((id): id is string => Boolean(id)),
    ),
  );
  if (uniqueInvItemIds.length === 0) return [];

  const invItems = await input.inventoryService.findItemsByIds(uniqueInvItemIds);
  const invById = new Map(invItems.map((item) => [item.id, item]));
  const simulatedAvailable = new Map<string, number>();

  for (const invItem of invItems) {
    for (const level of invItem.levels) {
      simulatedAvailable.set(
        `${invItem.id}::${level.locationId}`,
        level.availableQuantity,
      );
    }
  }

  const planned: CreateReservationInput[] = [];

  for (const line of input.items) {
    const invItemId = variantInvMap.get(line.variantId)?.[0];
    if (!invItemId || line.quantity <= 0) continue;

    const preferredLoc = line.locationId ?? input.explicitLocationId ?? null;
    const candidates = preferredLoc
      ? [
          preferredLoc,
          ...input.orderedLocationIds.filter((id) => id !== preferredLoc),
        ]
      : input.orderedLocationIds;

    if (candidates.length === 0) continue;

    const fullFitLocation = candidates.find(
      (locId) => (simulatedAvailable.get(`${invItemId}::${locId}`) ?? 0) >= line.quantity,
    );

    if (fullFitLocation) {
      const key = `${invItemId}::${fullFitLocation}`;
      simulatedAvailable.set(key, (simulatedAvailable.get(key) ?? 0) - line.quantity);
      planned.push({
        inventoryItemId: invItemId,
        locationId: fullFitLocation,
        quantity: line.quantity,
        lineItemId: line.lineItemId ?? undefined,
        description: input.description,
      });
      continue;
    }

    const totalAvailableAcrossCandidates = candidates.reduce(
      (sum, locId) =>
        sum + Math.max(0, simulatedAvailable.get(`${invItemId}::${locId}`) ?? 0),
      0,
    );

    if (totalAvailableAcrossCandidates >= line.quantity) {
      let remaining = line.quantity;
      for (const locId of candidates) {
        if (remaining <= 0) break;
        const key = `${invItemId}::${locId}`;
        const avail = Math.max(0, simulatedAvailable.get(key) ?? 0);
        if (avail === 0) continue;
        const take = Math.min(avail, remaining);
        simulatedAvailable.set(key, avail - take);
        planned.push({
          inventoryItemId: invItemId,
          locationId: locId,
          quantity: take,
          lineItemId: line.lineItemId ?? undefined,
          description: input.description,
        });
        remaining -= take;
      }
      continue;
    }

    // Delegate backorder vs InsufficientInventoryError enforcement to createReservation()
    const itemRecord = invById.get(invItemId);
    const primaryLocation = candidates[0]!;
    void itemRecord;
    planned.push({
      inventoryItemId: invItemId,
      locationId: primaryLocation,
      quantity: line.quantity,
      lineItemId: line.lineItemId ?? undefined,
      description: input.description,
    });
  }

  return planned;
}
