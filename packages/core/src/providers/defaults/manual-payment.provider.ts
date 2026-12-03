import { generateEntityId } from "@zay/db";
import type {
  PaymentAuthorizeInput,
  PaymentOperationResult,
  PaymentProvider,
  PaymentStatus,
} from "@zay/types";

interface StoredTransaction {
  transactionId: string;
  status: PaymentStatus;
  amount: number;
  currencyCode: string;
  refundedAmount: number;
}

/**
 * Built-in zero-plugin Manual / Cash-on-Delivery (COD) Payment Provider.
 */
export class ManualPaymentProvider implements PaymentProvider {
  readonly id = "manual";
  private readonly transactions = new Map<string, StoredTransaction>();

  async authorize(input: PaymentAuthorizeInput): Promise<PaymentOperationResult> {
    const transactionId = generateEntityId("pay");
    const tx: StoredTransaction = {
      transactionId,
      status: "authorized",
      amount: input.amount,
      currencyCode: input.currencyCode,
      refundedAmount: 0,
    };
    this.transactions.set(transactionId, tx);

    return {
      transactionId,
      status: tx.status,
      amount: tx.amount,
      currencyCode: tx.currencyCode,
      raw: { provider: this.id, referenceId: input.referenceId },
    };
  }

  async capture(transactionId: string, amount?: number): Promise<PaymentOperationResult> {
    const tx = this.transactions.get(transactionId);
    if (!tx) {
      throw new Error(`Manual payment transaction "${transactionId}" not found`);
    }
    tx.status = "captured";
    const capturedAmount = amount ?? tx.amount;

    return {
      transactionId: tx.transactionId,
      status: tx.status,
      amount: capturedAmount,
      currencyCode: tx.currencyCode,
    };
  }

  async refund(
    transactionId: string,
    amount: number,
    reason?: string,
  ): Promise<PaymentOperationResult> {
    const tx = this.transactions.get(transactionId);
    if (!tx) {
      throw new Error(`Manual payment transaction "${transactionId}" not found`);
    }
    tx.refundedAmount += amount;
    if (tx.refundedAmount >= tx.amount) {
      tx.status = "refunded";
    }

    return {
      transactionId: tx.transactionId,
      status: tx.status,
      amount,
      currencyCode: tx.currencyCode,
      raw: { refundedTotal: tx.refundedAmount, reason },
    };
  }

  async cancel(transactionId: string): Promise<PaymentOperationResult> {
    const tx = this.transactions.get(transactionId);
    if (!tx) {
      throw new Error(`Manual payment transaction "${transactionId}" not found`);
    }
    tx.status = "canceled";
    return {
      transactionId: tx.transactionId,
      status: tx.status,
      amount: tx.amount,
      currencyCode: tx.currencyCode,
    };
  }

  async getStatus(transactionId: string): Promise<PaymentStatus> {
    return this.transactions.get(transactionId)?.status ?? "error";
  }
}
