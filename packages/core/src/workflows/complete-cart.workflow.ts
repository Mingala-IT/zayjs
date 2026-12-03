import {
  cartPaymentCollectionLink,
  orderPaymentCollectionLink,
  type LinkRegistry,
} from "@zay/db";
import type {
  CartDTO,
  CreateReservationInput,
  EventBusLike,
  OrderDTO,
  PaymentCollectionDTO,
  ProviderRegistryLike,
} from "@zay/types";
import { formatOrderNumber } from "@zay/utils";
import type { CartService } from "../modules/cart/service.js";
import {
  createReserveInventoryStep,
  type InventoryService,
} from "../modules/inventory/service.js";
import type { OrderService } from "../modules/order/service.js";
import type { PaymentService } from "../modules/payment/service.js";
import type { PromotionService } from "../modules/promotion/service.js";
import type { StockLocationService } from "../modules/stock-location/service.js";
import { createStep, createWorkflow, stepResponse } from "../workflow/engine.js";

export interface CompleteCartWorkflowDeps {
  cartService: CartService;
  inventoryService: InventoryService;
  stockLocationService: StockLocationService;
  paymentService: PaymentService;
  orderService: OrderService;
  promotionService: PromotionService;
  linkRegistry: LinkRegistry;
  providers: ProviderRegistryLike;
  events: EventBusLike;
}

export interface CompleteCartInput {
  cartId: string;
  paymentProviderId?: string;
}

export interface CompleteCartResult {
  order: OrderDTO;
  paymentCollection: PaymentCollectionDTO;
  reservationIds: string[];
}

/**
 * Flagship Phase 2C Saga Workflow (`completeCartWorkflow`):
 * 1. Validate cart has items & isn't already completed
 * 2. Atomically reserve inventory for every linked inventory item (compensate: release reservations LIFO)
 * 3. Authorize payment via PaymentProvider & persist PaymentCollection (compensate: cancel payment)
 * 4. Create immutable Order snapshot, link Order <-> PaymentCollection, mark Cart completed (compensate: hardDelete order & unmark cart)
 * 5. Emit `orderCreated` hook, `order.placed` domain event, and send confirmation via NotificationProvider
 */
export function buildCompleteCartWorkflow(deps: CompleteCartWorkflowDeps) {
  const validateCartStep = createStep(
    "validate-cart-step",
    async (cartId: string) => {
      const cart = await deps.cartService.retrieve(cartId);
      if (!cart) throw new Error(`Cart "${cartId}" not found`);
      if (cart.completedAt) throw new Error(`Cart "${cartId}" is already completed`);
      if (cart.items.length === 0) throw new Error("Cannot complete an empty cart");
      return stepResponse(cart);
    },
  );

  const reserveInventoryStep = createReserveInventoryStep(deps.inventoryService);

  const authorizePaymentStep = createStep(
    "authorize-payment-step",
    async (input: { cart: CartDTO; paymentProviderId?: string }) => {
      const { collection, payment } = await deps.paymentService.authorizeCollection({
        amount: input.cart.total,
        currencyCode: input.cart.currencyCode,
        referenceId: input.cart.id,
        providerId: input.paymentProviderId,
      });
      await deps.linkRegistry.createLink(
        cartPaymentCollectionLink,
        input.cart.id,
        collection.id,
      );
      return stepResponse(
        { collection, payment },
        {
          cartId: input.cart.id,
          collectionId: collection.id,
          providerId: payment.providerId,
          externalTransactionId: payment.externalTransactionId,
        },
      );
    },
    async (comp) => {
      await deps.linkRegistry.dismissLink(
        cartPaymentCollectionLink,
        comp.cartId,
        comp.collectionId,
      );
      await deps.paymentService.cancelCollection(
        comp.collectionId,
        comp.providerId,
        comp.externalTransactionId,
      );
    },
  );

  const createOrderStep = createStep(
    "create-order-step",
    async (input: { cart: CartDTO; collectionId: string }) => {
      const order = await deps.orderService.create({
        regionId: input.cart.regionId,
        salesChannelId: input.cart.salesChannelId,
        customerId: input.cart.customerId,
        email: input.cart.email,
        currencyCode: input.cart.currencyCode,
        subtotal: input.cart.subtotal,
        discountTotal: input.cart.discountTotal,
        shippingTotal: input.cart.shippingTotal,
        taxTotal: input.cart.taxTotal,
        total: input.cart.total,
        shippingAddress: input.cart.shippingAddress,
        billingAddress: input.cart.billingAddress,
        paymentStatus: "authorized",
        items: input.cart.items.map((item) => ({
          productId: item.productId,
          variantId: item.variantId,
          title: item.title,
          variantTitle: item.variantTitle,
          sku: item.sku,
          unitPrice: item.unitPrice,
          quantity: item.quantity,
          subtotal: item.subtotal,
        })),
        metadata: { cartId: input.cart.id, promoCodes: input.cart.promoCodes },
      });

      await deps.linkRegistry.createLink(
        orderPaymentCollectionLink,
        order.id,
        input.collectionId,
      );
      await deps.cartService.markCompleted(input.cart.id, new Date());

      return stepResponse(order, {
        orderId: order.id,
        cartId: input.cart.id,
        collectionId: input.collectionId,
      });
    },
    async (comp) => {
      await deps.linkRegistry.dismissLink(
        orderPaymentCollectionLink,
        comp.orderId,
        comp.collectionId,
      );
      await deps.cartService.markCompleted(comp.cartId, null);
      await deps.orderService.hardDelete(comp.orderId);
    },
  );

  return createWorkflow(
    "completeCart",
    async (input: CompleteCartInput, helper): Promise<CompleteCartResult> => {
      const cart = await helper.runStep(validateCartStep, input.cartId);

      // Resolve inventory reservations for any cart variant linked to an inventory_item
      const variantIds = cart.items.map((i) => i.variantId);
      const { map: variantInvMap } = await deps.linkRegistry.findLinkedIds(
        "product_variant",
        "inventory_item",
        variantIds,
      );

      let defaultLocationId: string | null = null;
      if (cart.salesChannelId) {
        const { map: scLocMap } = await deps.linkRegistry.findLinkedIds(
          "sales_channel",
          "stock_location",
          [cart.salesChannelId],
        );
        defaultLocationId = scLocMap.get(cart.salesChannelId)?.[0] ?? null;
      }
      if (!defaultLocationId) {
        const locs = await deps.stockLocationService.list();
        defaultLocationId = locs[0]?.id ?? null;
      }

      const reservationInputs: CreateReservationInput[] = [];
      if (defaultLocationId) {
        for (const item of cart.items) {
          const invItemId = variantInvMap.get(item.variantId)?.[0];
          if (invItemId) {
            reservationInputs.push({
              inventoryItemId: invItemId,
              locationId: defaultLocationId,
              quantity: item.quantity,
              lineItemId: item.id,
              description: `Cart ${cart.id}`,
            });
          }
        }
      }

      const reservations =
        reservationInputs.length > 0
          ? await helper.runStep(reserveInventoryStep, reservationInputs)
          : [];

      const { collection } = await helper.runStep(authorizePaymentStep, {
        cart,
        paymentProviderId: input.paymentProviderId,
      });

      const order = await helper.runStep(createOrderStep, {
        cart,
        collectionId: collection.id,
      });

      // Increment usage counts for applied promotions
      for (const code of cart.promoCodes) {
        const promo = await deps.promotionService.findByCode(code);
        if (promo) {
          await deps.promotionService.incrementUsage(promo.id);
        }
      }

      await helper.emitHook("orderCreated", { order, paymentCollection: collection });
      await deps.events.emit("order.placed", {
        orderId: order.id,
        total: order.total,
        currencyCode: order.currencyCode,
      });

      if (order.email) {
        const notifier = deps.providers.get("notification");
        await notifier
          .send({
            channel: "email",
            to: order.email,
            template: "order.placed",
            subject: `Order ${formatOrderNumber(order.displayId)} confirmed`,
            data: { orderId: order.id, total: order.total, currencyCode: order.currencyCode },
          })
          .catch(() => {});
      }

      return {
        order,
        paymentCollection: collection,
        reservationIds: reservations.map((r) => r.id),
      };
    },
  );
}
