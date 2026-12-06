export interface OutboxWebhookJobData {
  eventId: string;
  eventName: string;
  payload: unknown;
  createdAt: string;
}

export interface QueueStatsDTO {
  mode: "local" | "bullmq" | "memory";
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

export interface CronQueueAdapter {
  upsertScheduler(jobName: string, pattern: string): Promise<void>;
  removeScheduler?(jobName: string): Promise<void> | void;
  enqueueNow(jobName: string): Promise<void>;
  startWorker(processor: (jobName: string) => Promise<void>): void;
  getStats(): Promise<QueueStatsDTO>;
  close(): Promise<void>;
}

export interface RateLimitConsumeResult {
  count: number;
  resetAt: number;
}

export interface RateLimitStore {
  consume(
    key: string,
    windowMs: number,
    maxRequests: number,
  ): Promise<RateLimitConsumeResult> | RateLimitConsumeResult;
}

export interface CacheStore {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlMs?: number): Promise<void>;
  del(key: string): Promise<void>;
  delByPrefix(prefix: string): Promise<void>;
  clear(): Promise<void>;
}

export interface RuntimeAdaptersRegistration {
  mode?: string;
  outboxQueue?: OutboxQueueAdapter;
  cronAdapter?: CronQueueAdapter;
  rateLimitStore?: RateLimitStore;
  cacheStore?: CacheStore;
  healthCheck?: () => Promise<void>;
  shutdown?: () => Promise<void>;
}
