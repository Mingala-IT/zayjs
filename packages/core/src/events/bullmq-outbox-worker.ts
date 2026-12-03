import { Queue, Worker, type ConnectionOptions, type Job } from "bullmq";
import { parseRedisConnectionOptions } from "../redis/connection.js";

export const WEBHOOK_QUEUE_NAME = "zay-webhooks";

export interface OutboxWebhookJobData {
  eventId: string;
  eventName: string;
  payload: unknown;
  createdAt: string;
}

export interface QueueStatsDTO {
  mode: "bullmq" | "memory";
  queueName: string;
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
}

export interface DeadLetterJobDTO {
  jobId: string;
  name: string;
  data: OutboxWebhookJobData;
  attemptsMade: number;
  maxAttempts: number;
  failedReason: string;
  timestamp: number;
  finishedOn: number | null;
}

export interface OutboxQueueAdapter {
  enqueue(job: OutboxWebhookJobData): Promise<void>;
  getStats(): Promise<QueueStatsDTO>;
  listFailed(limit?: number): Promise<DeadLetterJobDTO[]>;
  retryFailed(jobId: string): Promise<boolean>;
  removeFailed(jobId: string): Promise<boolean>;
  startWorker(processor: (job: OutboxWebhookJobData, attempt: number) => Promise<void>): void;
  close(): Promise<void>;
}

export interface BullMQOutboxQueueOptions {
  redisUrl: string;
  queueName?: string;
  prefix?: string;
  attempts?: number;
  backoffDelayMs?: number;
  concurrency?: number;
}

/**
 * BullMQ-backed distributed queue & worker for Event Outbox webhook delivery.
 * Provides automatic exponential backoff, deduplication via `jobId: eventId`,
 * and Dead-Letter Queue (DLQ) inspection & replay.
 */
export class BullMQOutboxQueue implements OutboxQueueAdapter {
  private readonly queueName: string;
  private readonly prefix: string;
  private readonly connection: ConnectionOptions;
  private readonly attempts: number;
  private readonly backoffDelayMs: number;
  private readonly concurrency: number;
  private readonly queue: Queue<OutboxWebhookJobData>;
  private worker: Worker<OutboxWebhookJobData> | null = null;

  constructor(options: BullMQOutboxQueueOptions) {
    this.queueName = options.queueName ?? WEBHOOK_QUEUE_NAME;
    this.prefix = options.prefix ?? "zay";
    this.connection = parseRedisConnectionOptions(options.redisUrl);
    this.attempts = options.attempts ?? 5;
    this.backoffDelayMs = options.backoffDelayMs ?? 2_000;
    this.concurrency = options.concurrency ?? 10;

    this.queue = new Queue<OutboxWebhookJobData>(this.queueName, {
      connection: this.connection,
      prefix: this.prefix,
      defaultJobOptions: {
        attempts: this.attempts,
        backoff: {
          type: "exponential",
          delay: this.backoffDelayMs,
        },
        removeOnComplete: { count: 1_000 },
        removeOnFail: false, // Retain dead-lettered jobs for inspection & replay
      },
    });
  }

  async enqueue(job: OutboxWebhookJobData): Promise<void> {
    await this.queue.add(job.eventName, job, {
      jobId: job.eventId,
    });
  }

  startWorker(
    processor: (job: OutboxWebhookJobData, attempt: number) => Promise<void>,
  ): void {
    if (this.worker) return;
    this.worker = new Worker<OutboxWebhookJobData>(
      this.queueName,
      async (job: Job<OutboxWebhookJobData>) => {
        await processor(job.data, job.attemptsMade + 1);
      },
      {
        connection: this.connection,
        prefix: this.prefix,
        concurrency: this.concurrency,
      },
    );

    this.worker.on("failed", (job, err) => {
      console.error(
        `[zay:bullmq:webhooks] Job "${job?.id ?? "unknown"}" failed (attempt ${job?.attemptsMade ?? 0}):`,
        err.message,
      );
    });
  }

  async getStats(): Promise<QueueStatsDTO> {
    const counts = await this.queue.getJobCounts(
      "waiting",
      "active",
      "completed",
      "failed",
      "delayed",
    );
    return {
      mode: "bullmq",
      queueName: this.queueName,
      waiting: counts.waiting ?? 0,
      active: counts.active ?? 0,
      completed: counts.completed ?? 0,
      failed: counts.failed ?? 0,
      delayed: counts.delayed ?? 0,
    };
  }

  async listFailed(limit = 50): Promise<DeadLetterJobDTO[]> {
    const safeLimit = Math.min(200, Math.max(1, limit));
    const jobs = await this.queue.getFailed(0, safeLimit - 1);
    return jobs.map((job) => ({
      jobId: String(job.id ?? ""),
      name: job.name,
      data: job.data,
      attemptsMade: job.attemptsMade,
      maxAttempts: job.opts.attempts ?? this.attempts,
      failedReason: job.failedReason ?? "Unknown error",
      timestamp: job.timestamp,
      finishedOn: job.finishedOn ?? null,
    }));
  }

  async retryFailed(jobId: string): Promise<boolean> {
    const job = await this.queue.getJob(jobId);
    if (!job) return false;
    await job.retry();
    return true;
  }

  async removeFailed(jobId: string): Promise<boolean> {
    const job = await this.queue.getJob(jobId);
    if (!job) return false;
    await job.remove();
    return true;
  }

  async close(): Promise<void> {
    if (this.worker) {
      await this.worker.close();
      this.worker = null;
    }
    await this.queue.close();
  }
}
