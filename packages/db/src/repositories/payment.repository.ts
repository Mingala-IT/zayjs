import { and, eq, inArray, isNull } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type {
  PaymentCollectionDTO,
  PaymentCollectionStatus,
  PaymentRecordDTO,
  PaymentRefundDTO,
} from "@zay/types";
import { generateEntityId } from "../id.js";
import {
  paymentCollections,
  paymentRefunds,
  payments,
} from "../schemas/payment.js";

export interface PaymentRepository {
  createCollection(input: {
    currencyCode: string;
    amount: number;
  }): Promise<PaymentCollectionDTO>;
  findCollectionsByIds(ids: string[]): Promise<PaymentCollectionDTO[]>;
  addAuthorizedPayment(input: {
    paymentCollectionId: string;
    providerId: string;
    externalTransactionId: string;
    currencyCode: string;
    amount: number;
  }): Promise<PaymentRecordDTO>;
  findPaymentById(paymentId: string): Promise<PaymentRecordDTO | null>;
  findPaymentByExternalTransactionId(
    externalTransactionId: string,
  ): Promise<PaymentRecordDTO | null>;
  recordCapture(paymentId: string, amount: number): Promise<PaymentCollectionDTO | null>;
  recordRefund(
    paymentId: string,
    amount: number,
    reason?: string,
  ): Promise<{ collection: PaymentCollectionDTO; refund: PaymentRefundDTO } | null>;
  markPaymentStatus(
    paymentId: string,
    status: "authorized" | "captured" | "canceled" | "error",
  ): Promise<PaymentCollectionDTO | null>;
  markCollectionCanceled(collectionId: string): Promise<void>;
}

function computeCollectionStatus(col: {
  amount: number;
  authorizedAmount: number;
  capturedAmount: number;
  refundedAmount: number;
}): PaymentCollectionStatus {
  if (col.refundedAmount > 0 && col.refundedAmount >= col.capturedAmount && col.capturedAmount > 0) {
    return "refunded";
  }
  if (col.refundedAmount > 0) return "partially_refunded";
  if (col.capturedAmount >= col.amount && col.amount > 0) return "captured";
  if (col.capturedAmount > 0) return "partially_captured";
  if (col.authorizedAmount > 0) return "authorized";
  return "not_paid";
}

export class InMemoryPaymentRepository implements PaymentRepository {
  private readonly cols = new Map<string, Omit<PaymentCollectionDTO, "payments">>();
  private readonly payMap = new Map<string, Omit<PaymentRecordDTO, "refunds">>();
  private readonly refundMap = new Map<string, PaymentRefundDTO[]>();

  private hydrateCollection(
    base: Omit<PaymentCollectionDTO, "payments">,
  ): PaymentCollectionDTO {
    const colPayments: PaymentRecordDTO[] = Array.from(this.payMap.values())
      .filter((p) => p.paymentCollectionId === base.id)
      .map((p) => ({
        ...p,
        refunds: [...(this.refundMap.get(p.id) ?? [])],
      }));
    return { ...base, payments: colPayments };
  }

  async createCollection(input: {
    currencyCode: string;
    amount: number;
  }): Promise<PaymentCollectionDTO> {
    const id = generateEntityId("paycol");
    const now = new Date().toISOString();
    const base: Omit<PaymentCollectionDTO, "payments"> = {
      id,
      currencyCode: input.currencyCode.toLowerCase(),
      amount: input.amount,
      authorizedAmount: 0,
      capturedAmount: 0,
      refundedAmount: 0,
      status: "not_paid",
      createdAt: now,
      updatedAt: now,
    };
    this.cols.set(id, base);
    return this.hydrateCollection(base);
  }

  async findCollectionsByIds(ids: string[]): Promise<PaymentCollectionDTO[]> {
    return ids
      .map((id) => this.cols.get(id))
      .filter((c): c is Omit<PaymentCollectionDTO, "payments"> => Boolean(c))
      .map((c) => this.hydrateCollection(c));
  }

  async addAuthorizedPayment(input: {
    paymentCollectionId: string;
    providerId: string;
    externalTransactionId: string;
    currencyCode: string;
    amount: number;
  }): Promise<PaymentRecordDTO> {
    const id = generateEntityId("pay");
    const now = new Date().toISOString();
    const rec: Omit<PaymentRecordDTO, "refunds"> = {
      id,
      paymentCollectionId: input.paymentCollectionId,
      providerId: input.providerId,
      externalTransactionId: input.externalTransactionId,
      currencyCode: input.currencyCode.toLowerCase(),
      amount: input.amount,
      capturedAmount: 0,
      refundedAmount: 0,
      status: "authorized",
      createdAt: now,
    };
    this.payMap.set(id, rec);

    const col = this.cols.get(input.paymentCollectionId);
    if (col) {
      col.authorizedAmount += input.amount;
      col.status = computeCollectionStatus(col);
      col.updatedAt = now;
    }

    return { ...rec, refunds: [] };
  }

  async findPaymentById(paymentId: string): Promise<PaymentRecordDTO | null> {
    const p = this.payMap.get(paymentId);
    if (!p) return null;
    return { ...p, refunds: [...(this.refundMap.get(p.id) ?? [])] };
  }

  async findPaymentByExternalTransactionId(
    externalTransactionId: string,
  ): Promise<PaymentRecordDTO | null> {
    for (const p of this.payMap.values()) {
      if (p.externalTransactionId === externalTransactionId) {
        return { ...p, refunds: [...(this.refundMap.get(p.id) ?? [])] };
      }
    }
    return null;
  }

  async recordCapture(
    paymentId: string,
    amount: number,
  ): Promise<PaymentCollectionDTO | null> {
    const p = this.payMap.get(paymentId);
    if (!p) return null;
    p.capturedAmount += amount;
    p.status = p.capturedAmount >= p.amount ? "captured" : "partially_captured";

    const col = this.cols.get(p.paymentCollectionId);
    if (!col) return null;
    col.capturedAmount += amount;
    col.status = computeCollectionStatus(col);
    col.updatedAt = new Date().toISOString();
    return this.hydrateCollection(col);
  }

  async recordRefund(
    paymentId: string,
    amount: number,
    reason?: string,
  ): Promise<{ collection: PaymentCollectionDTO; refund: PaymentRefundDTO } | null> {
    const p = this.payMap.get(paymentId);
    if (!p) return null;
    p.refundedAmount += amount;
    p.status = p.refundedAmount >= p.capturedAmount ? "refunded" : "partially_refunded";

    const refund: PaymentRefundDTO = {
      id: generateEntityId("ref"),
      paymentId,
      amount,
      reason: reason ?? null,
      createdAt: new Date().toISOString(),
    };
    const list = this.refundMap.get(paymentId) ?? [];
    list.push(refund);
    this.refundMap.set(paymentId, list);

    const col = this.cols.get(p.paymentCollectionId);
    if (!col) return null;
    col.refundedAmount += amount;
    col.status = computeCollectionStatus(col);
    col.updatedAt = new Date().toISOString();
    return { collection: this.hydrateCollection(col), refund };
  }

  async markPaymentStatus(
    paymentId: string,
    status: "authorized" | "captured" | "canceled" | "error",
  ): Promise<PaymentCollectionDTO | null> {
    const p = this.payMap.get(paymentId);
    if (!p) return null;
    p.status = status;
    const col = this.cols.get(p.paymentCollectionId);
    if (!col) return null;
    if (status === "canceled" || status === "error") {
      col.authorizedAmount = Math.max(0, col.authorizedAmount - p.amount);
      col.status = col.capturedAmount > 0 ? computeCollectionStatus(col) : "canceled";
    } else {
      col.status = computeCollectionStatus(col);
    }
    col.updatedAt = new Date().toISOString();
    return this.hydrateCollection(col);
  }

  async markCollectionCanceled(collectionId: string): Promise<void> {
    const col = this.cols.get(collectionId);
    if (col) {
      col.status = "canceled";
      col.updatedAt = new Date().toISOString();
    }
  }
}

export class PostgresPaymentRepository implements PaymentRepository {
  constructor(private readonly db: NodePgDatabase<Record<string, unknown>>) {}

  async createCollection(input: {
    currencyCode: string;
    amount: number;
  }): Promise<PaymentCollectionDTO> {
    const id = generateEntityId("paycol");
    const [row] = await this.db
      .insert(paymentCollections)
      .values({
        id,
        currencyCode: input.currencyCode.toLowerCase(),
        amount: input.amount,
        status: "not_paid",
      })
      .returning();

    return {
      id: row!.id,
      currencyCode: row!.currencyCode,
      amount: row!.amount,
      authorizedAmount: row!.authorizedAmount,
      capturedAmount: row!.capturedAmount,
      refundedAmount: row!.refundedAmount,
      status: row!.status as PaymentCollectionStatus,
      payments: [],
      createdAt: row!.createdAt.toISOString(),
      updatedAt: row!.updatedAt.toISOString(),
    };
  }

  async findCollectionsByIds(ids: string[]): Promise<PaymentCollectionDTO[]> {
    if (ids.length === 0) return [];
    const colRows = await this.db
      .select()
      .from(paymentCollections)
      .where(and(inArray(paymentCollections.id, ids), isNull(paymentCollections.deletedAt)));

    if (colRows.length === 0) return [];
    const payRows = await this.db
      .select()
      .from(payments)
      .where(inArray(payments.paymentCollectionId, ids));

    const payIds = payRows.map((p) => p.id);
    const refRows =
      payIds.length > 0
        ? await this.db
            .select()
            .from(paymentRefunds)
            .where(inArray(paymentRefunds.paymentId, payIds))
        : [];

    const refsByPay = new Map<string, PaymentRefundDTO[]>();
    for (const r of refRows) {
      const list = refsByPay.get(r.paymentId) ?? [];
      list.push({
        id: r.id,
        paymentId: r.paymentId,
        amount: r.amount,
        reason: r.reason ?? null,
        createdAt: r.createdAt.toISOString(),
      });
      refsByPay.set(r.paymentId, list);
    }

    const paysByCol = new Map<string, PaymentRecordDTO[]>();
    for (const p of payRows) {
      const list = paysByCol.get(p.paymentCollectionId) ?? [];
      list.push({
        id: p.id,
        paymentCollectionId: p.paymentCollectionId,
        providerId: p.providerId,
        externalTransactionId: p.externalTransactionId,
        currencyCode: p.currencyCode,
        amount: p.amount,
        capturedAmount: p.capturedAmount,
        refundedAmount: p.refundedAmount,
        status: p.status,
        refunds: refsByPay.get(p.id) ?? [],
        createdAt: p.createdAt.toISOString(),
      });
      paysByCol.set(p.paymentCollectionId, list);
    }

    return colRows.map((c) => ({
      id: c.id,
      currencyCode: c.currencyCode,
      amount: c.amount,
      authorizedAmount: c.authorizedAmount,
      capturedAmount: c.capturedAmount,
      refundedAmount: c.refundedAmount,
      status: c.status as PaymentCollectionStatus,
      payments: paysByCol.get(c.id) ?? [],
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    }));
  }

  async addAuthorizedPayment(input: {
    paymentCollectionId: string;
    providerId: string;
    externalTransactionId: string;
    currencyCode: string;
    amount: number;
  }): Promise<PaymentRecordDTO> {
    const id = generateEntityId("pay");
    const [row] = await this.db
      .insert(payments)
      .values({
        id,
        paymentCollectionId: input.paymentCollectionId,
        providerId: input.providerId,
        externalTransactionId: input.externalTransactionId,
        currencyCode: input.currencyCode.toLowerCase(),
        amount: input.amount,
        status: "authorized",
      })
      .returning();

    const [col] = await this.db
      .select()
      .from(paymentCollections)
      .where(eq(paymentCollections.id, input.paymentCollectionId))
      .limit(1);

    if (col) {
      const nextAuth = col.authorizedAmount + input.amount;
      const status = computeCollectionStatus({
        amount: col.amount,
        authorizedAmount: nextAuth,
        capturedAmount: col.capturedAmount,
        refundedAmount: col.refundedAmount,
      });
      await this.db
        .update(paymentCollections)
        .set({ authorizedAmount: nextAuth, status, updatedAt: new Date() })
        .where(eq(paymentCollections.id, col.id));
    }

    return {
      id: row!.id,
      paymentCollectionId: row!.paymentCollectionId,
      providerId: row!.providerId,
      externalTransactionId: row!.externalTransactionId,
      currencyCode: row!.currencyCode,
      amount: row!.amount,
      capturedAmount: row!.capturedAmount,
      refundedAmount: row!.refundedAmount,
      status: row!.status,
      refunds: [],
      createdAt: row!.createdAt.toISOString(),
    };
  }

  async findPaymentById(paymentId: string): Promise<PaymentRecordDTO | null> {
    const [row] = await this.db
      .select()
      .from(payments)
      .where(eq(payments.id, paymentId))
      .limit(1);
    if (!row) return null;
    const refs = await this.db
      .select()
      .from(paymentRefunds)
      .where(eq(paymentRefunds.paymentId, paymentId));
    return {
      id: row.id,
      paymentCollectionId: row.paymentCollectionId,
      providerId: row.providerId,
      externalTransactionId: row.externalTransactionId,
      currencyCode: row.currencyCode,
      amount: row.amount,
      capturedAmount: row.capturedAmount,
      refundedAmount: row.refundedAmount,
      status: row.status,
      refunds: refs.map((r) => ({
        id: r.id,
        paymentId: r.paymentId,
        amount: r.amount,
        reason: r.reason ?? null,
        createdAt: r.createdAt.toISOString(),
      })),
      createdAt: row.createdAt.toISOString(),
    };
  }

  async findPaymentByExternalTransactionId(
    externalTransactionId: string,
  ): Promise<PaymentRecordDTO | null> {
    const [row] = await this.db
      .select()
      .from(payments)
      .where(eq(payments.externalTransactionId, externalTransactionId))
      .limit(1);
    if (!row) return null;
    return this.findPaymentById(row.id);
  }

  async recordCapture(
    paymentId: string,
    amount: number,
  ): Promise<PaymentCollectionDTO | null> {
    const [p] = await this.db
      .select()
      .from(payments)
      .where(eq(payments.id, paymentId))
      .limit(1);
    if (!p) return null;

    const nextCap = p.capturedAmount + amount;
    await this.db
      .update(payments)
      .set({
        capturedAmount: nextCap,
        status: nextCap >= p.amount ? "captured" : "partially_captured",
        updatedAt: new Date(),
      })
      .where(eq(payments.id, p.id));

    const [col] = await this.db
      .select()
      .from(paymentCollections)
      .where(eq(paymentCollections.id, p.paymentCollectionId))
      .limit(1);
    if (!col) return null;

    const colCap = col.capturedAmount + amount;
    const status = computeCollectionStatus({
      amount: col.amount,
      authorizedAmount: col.authorizedAmount,
      capturedAmount: colCap,
      refundedAmount: col.refundedAmount,
    });
    await this.db
      .update(paymentCollections)
      .set({ capturedAmount: colCap, status, updatedAt: new Date() })
      .where(eq(paymentCollections.id, col.id));

    const [hydrated] = await this.findCollectionsByIds([col.id]);
    return hydrated ?? null;
  }

  async recordRefund(
    paymentId: string,
    amount: number,
    reason?: string,
  ): Promise<{ collection: PaymentCollectionDTO; refund: PaymentRefundDTO } | null> {
    const [p] = await this.db
      .select()
      .from(payments)
      .where(eq(payments.id, paymentId))
      .limit(1);
    if (!p) return null;

    const nextRef = p.refundedAmount + amount;
    await this.db
      .update(payments)
      .set({
        refundedAmount: nextRef,
        status: nextRef >= p.capturedAmount ? "refunded" : "partially_refunded",
        updatedAt: new Date(),
      })
      .where(eq(payments.id, p.id));

    const [refRow] = await this.db
      .insert(paymentRefunds)
      .values({
        id: generateEntityId("ref"),
        paymentId,
        amount,
        reason: reason ?? null,
      })
      .returning();

    const [col] = await this.db
      .select()
      .from(paymentCollections)
      .where(eq(paymentCollections.id, p.paymentCollectionId))
      .limit(1);
    if (!col) return null;

    const colRef = col.refundedAmount + amount;
    const status = computeCollectionStatus({
      amount: col.amount,
      authorizedAmount: col.authorizedAmount,
      capturedAmount: col.capturedAmount,
      refundedAmount: colRef,
    });
    await this.db
      .update(paymentCollections)
      .set({ refundedAmount: colRef, status, updatedAt: new Date() })
      .where(eq(paymentCollections.id, col.id));

    const [hydrated] = await this.findCollectionsByIds([col.id]);
    if (!hydrated) return null;
    return {
      collection: hydrated,
      refund: {
        id: refRow!.id,
        paymentId: refRow!.paymentId,
        amount: refRow!.amount,
        reason: refRow!.reason ?? null,
        createdAt: refRow!.createdAt.toISOString(),
      },
    };
  }

  async markPaymentStatus(
    paymentId: string,
    status: "authorized" | "captured" | "canceled" | "error",
  ): Promise<PaymentCollectionDTO | null> {
    const [p] = await this.db
      .select()
      .from(payments)
      .where(eq(payments.id, paymentId))
      .limit(1);
    if (!p) return null;

    await this.db
      .update(payments)
      .set({ status, updatedAt: new Date() })
      .where(eq(payments.id, paymentId));

    const [col] = await this.db
      .select()
      .from(paymentCollections)
      .where(eq(paymentCollections.id, p.paymentCollectionId))
      .limit(1);
    if (!col) return null;

    if (status === "canceled" || status === "error") {
      const nextAuth = Math.max(0, col.authorizedAmount - p.amount);
      const nextStatus =
        col.capturedAmount > 0
          ? computeCollectionStatus({
              amount: col.amount,
              authorizedAmount: nextAuth,
              capturedAmount: col.capturedAmount,
              refundedAmount: col.refundedAmount,
            })
          : "canceled";
      await this.db
        .update(paymentCollections)
        .set({ authorizedAmount: nextAuth, status: nextStatus, updatedAt: new Date() })
        .where(eq(paymentCollections.id, col.id));
    }

    const [hydrated] = await this.findCollectionsByIds([col.id]);
    return hydrated ?? null;
  }

  async markCollectionCanceled(collectionId: string): Promise<void> {
    await this.db
      .update(paymentCollections)
      .set({ status: "canceled", updatedAt: new Date() })
      .where(eq(paymentCollections.id, collectionId));
  }
}
