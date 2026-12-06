import { Queue, Worker, type ConnectionOptions, type Job } from "bullmq";
import type { CronQueueAdapter, QueueStatsDTO } from "@zay/types";
import { parseRedisConnectionOptions } from "./connection.js";

export const CRON_QUEUE_NAME = "zay-cron";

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

  async removeScheduler(jobName: string): Promise<void> {
    await this.queue.removeJobScheduler(`cron:${jobName}`);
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
