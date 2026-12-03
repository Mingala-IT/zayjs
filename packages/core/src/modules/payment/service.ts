import type { PaymentRepository } from "@zay/db";
import type {
  EventBusLike,
  PaymentCollectionDTO,
  PaymentRecordDTO,
  PaymentRefundDTO,
  ProviderRegistryLike,
} from "@zay/types";

export class PaymentService {
  constructor(
    private readonly repo: PaymentRepository,
    private readonly providers: ProviderRegistryLike,
    private readonly events?: EventBusLike,
  ) {}

  findCollectionsByIds(ids: string[]): Promise<PaymentCollectionDTO[]> {
    return this.repo.findCollectionsByIds(ids);
  }

  findPaymentById(paymentId: string): Promise<PaymentRecordDTO | null> {
    return this.repo.findPaymentById(paymentId);
  }

  async authorizeCollection(input: {
    amount: number;
    currencyCode: string;
    referenceId: string;
    providerId?: string;
  }): Promise<{ collection: PaymentCollectionDTO; payment: PaymentRecordDTO }> {
    const provider = this.providers.get("payment", input.providerId);
    const authRes = await provider.authorize({
      amount: input.amount,
      currencyCode: input.currencyCode,
      referenceId: input.referenceId,
    });

    const collection = await this.repo.createCollection({
      currencyCode: input.currencyCode,
      amount: input.amount,
    });

    const payment = await this.repo.addAuthorizedPayment({
      paymentCollectionId: collection.id,
      providerId: provider.id,
      externalTransactionId: authRes.transactionId,
      currencyCode: input.currencyCode,
      amount: input.amount,
    });

    const [hydrated] = await this.repo.findCollectionsByIds([collection.id]);
    return { collection: hydrated ?? collection, payment };
  }

  async cancelCollection(
    collectionId: string,
    providerId: string,
    externalTransactionId: string,
  ): Promise<void> {
    const provider = this.providers.get("payment", providerId);
    await provider.cancel(externalTransactionId).catch(() => {});
    await this.repo.markCollectionCanceled(collectionId);
  }

  async capturePayment(
    paymentId: string,
    amount?: number,
  ): Promise<PaymentCollectionDTO> {
    const payment = await this.repo.findPaymentById(paymentId);
    if (!payment) throw new Error(`Payment "${paymentId}" not found`);

    const captureAmount = amount ?? payment.amount - payment.capturedAmount;
    if (captureAmount <= 0) {
      throw new Error(`Payment "${paymentId}" has no remaining capturable amount`);
    }

    const provider = this.providers.get("payment", payment.providerId);
    await provider.capture(payment.externalTransactionId, captureAmount);

    const collection = await this.repo.recordCapture(paymentId, captureAmount);
    if (!collection) throw new Error(`Payment collection not found for "${paymentId}"`);

    await this.events?.emit("payment.captured", {
      paymentId,
      amount: captureAmount,
    });

    return collection;
  }

  async refundPayment(
    paymentId: string,
    amount: number,
    reason?: string,
  ): Promise<{ collection: PaymentCollectionDTO; refund: PaymentRefundDTO }> {
    const payment = await this.repo.findPaymentById(paymentId);
    if (!payment) throw new Error(`Payment "${paymentId}" not found`);

    const refundable = payment.capturedAmount - payment.refundedAmount;
    if (amount > refundable) {
      throw new Error(
        `Refund amount ${amount} exceeds refundable balance ${refundable} for payment "${paymentId}"`,
      );
    }

    const provider = this.providers.get("payment", payment.providerId);
    await provider.refund(payment.externalTransactionId, amount, reason);

    const result = await this.repo.recordRefund(paymentId, amount, reason);
    if (!result) throw new Error(`Failed to record refund for payment "${paymentId}"`);
    return result;
  }
}
