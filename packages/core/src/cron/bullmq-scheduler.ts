import { Queue, Worker, type ConnectionOptions, type Job } from "bullmq";
import type { CronJobInfo, CronSchedulerLike } from "@zay/types";
import type { QueueStatsDTO } from "../events/bullmq-outbox-worker.js";
import { parseRedisConnectionOptions } from "../redis/connection.js";

export const CRON_QUEUE_NAME = "zay-cron";

interface RegisteredBullCronJob {
  name: string;
  expression: string;
  pattern: string;
  handler: () => Promise<void> | void;
  lastRunAt?: string;
}

export interface CronQueueAdapter {
  upsertScheduler(jobName: string, pattern: string): Promise<void>;
  enqueueNow(jobName: string): Promise<void>;
  startWorker(processor: (jobName: string) => Promise<void>): void;
  getStats(): Promise<QueueStatsDTO>;
  close(): Promise<void>;
}

/**
 * Normalizes shorthand cron presets (`@hourly`, `@daily`, etc.) into standard
 * 5-field cron patterns accepted by BullMQ job schedulers.
 */
export function normalizeCronPattern(expression: string): string {
  const trimmed = expression.trim();
  switch (trimmed.toLowerCase()) {
    case "@yearly":
    case "@annually":
      return "0 0 1 1 *";
    case "@monthly":
      return "0 0 1 * *";
    case "@weekly":
      return "0 0 * * 0";
    case "@daily":
    case "@midnight":
      return "0 0 * * *";
    case "@hourly":
      return "0 * * * *";
    default:
      return trimmed;
  }
}

export class BullMQCronAdapter implements CronQueueAdapter {
  private readonly queueName: string;
  private readonly prefix: string;
  private readonly connection: ConnectionOptions;
  private readonly queue: Queue<{ jobName: string }>;
  private worker: Worker<{ jobName: string }> | null = null;

  constructor(options: { redisUrl: string; queueName?: string; prefix?: string }) {
    this.queueName = options.queueName ?? CRON_QUEUE_NAME;
    this.prefix = options.prefix ?? "zay";
    this.connection = parseRedisConnectionOptions(options.redisUrl);
    this.queue = new Queue<{ jobName: string }>(this.queueName, {
      connection: this.connection,
      prefix: this.prefix,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: "exponential", delay: 5_000 },
        removeOnComplete: { count: 200 },
        removeOnFail: { count: 200 },
      },
    });
  }

  async upsertScheduler(jobName: string, pattern: string): Promise<void> {
    await this.queue.upsertJobScheduler(
      `cron:${jobName}`,
      { pattern },
      {
        name: jobName,
        data: { jobName },
      },
    );
  }

  async enqueueNow(jobName: string): Promise<void> {
    await this.queue.add(jobName, { jobName });
  }

  startWorker(processor: (jobName: string) => Promise<void>): void {
    if (this.worker) return;
    this.worker = new Worker<{ jobName: string }>(
      this.queueName,
      async (job: Job<{ jobName: string }>) => {
        await processor(job.data.jobName ?? job.name);
      },
      {
        connection: this.connection,
        prefix: this.prefix,
        concurrency: 5,
      },
    );

    this.worker.on("failed", (job, err) => {
      console.error(
        `[zay:bullmq:cron] Scheduled job "${job?.name ?? "unknown"}" failed:`,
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

  async close(): Promise<void> {
    if (this.worker) {
      await this.worker.close();
      this.worker = null;
    }
    await this.queue.close();
  }
}

export interface BullMQCronSchedulerOptions {
  redisUrl?: string;
  adapter?: CronQueueAdapter;
  /** Whether this replica should execute scheduled jobs (false in `WORKER_MODE=web`). */
  runWorker?: boolean;
}

/**
 * Distributed CronScheduler backed by BullMQ repeatable job schedulers.
 * Guarantees each scheduled tick runs once across N horizontal server replicas.
 */
export class BullMQCronScheduler implements CronSchedulerLike {
  private readonly jobs = new Map<string, RegisteredBullCronJob>();
  private readonly adapter: CronQueueAdapter;
  private readonly runWorker: boolean;
  private started = false;

  constructor(options: BullMQCronSchedulerOptions) {
    if (options.adapter) {
      this.adapter = options.adapter;
    } else if (options.redisUrl) {
      this.adapter = new BullMQCronAdapter({ redisUrl: options.redisUrl });
    } else {
      throw new Error("BullMQCronScheduler requires either `redisUrl` or `adapter`");
    }
    this.runWorker = options.runWorker ?? true;
  }

  schedule(
    name: string,
    expression: string,
    handler: () => Promise<void> | void,
  ): void {
    const pattern = normalizeCronPattern(expression);
    const job: RegisteredBullCronJob = { name, expression, pattern, handler };
    this.jobs.set(name, job);

    if (this.started) {
      void this.adapter.upsertScheduler(name, pattern).catch((err) => {
        console.error(`[zay:bullmq:cron] Failed to register scheduler "${name}":`, err);
      });
    }
  }

  async trigger(name: string): Promise<void> {
    const job = this.jobs.get(name);
    if (!job) {
      throw new Error(`Cron job "${name}" is not registered`);
    }
    job.lastRunAt = new Date().toISOString();
    await job.handler();
  }

  list(): CronJobInfo[] {
    return Array.from(this.jobs.values()).map((j) => ({
      name: j.name,
      expression: j.expression,
      running: this.started,
      lastRunAt: j.lastRunAt,
    }));
  }

  getStats(): Promise<QueueStatsDTO> {
    return this.adapter.getStats();
  }

  async start(): Promise<void> {
    if (this.started) return;
    this.started = true;

    for (const job of this.jobs.values()) {
      await this.adapter.upsertScheduler(job.name, job.pattern);
    }

    if (this.runWorker) {
      this.adapter.startWorker(async (jobName) => {
        await this.trigger(jobName);
      });
    }
  }

  async stopAll(): Promise<void> {
    this.started = false;
    await this.adapter.close();
  }
}
