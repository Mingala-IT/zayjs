import type { CronJobInfo, CronSchedulerLike } from "@zay/types";

interface RegisteredCronJob {
  name: string;
  expression: string;
  handler: () => Promise<void> | void;
  timer?: ReturnType<typeof setInterval>;
  lastRunAt?: string;
}

/**
 * Lightweight interval parser supporting standard simple cron expressions
 * (e.g. `* /5 * * * *` -> 5 minutes) and `@hourly` / `@daily` presets.
 */
function estimateIntervalMs(expression: string): number {
  const trimmed = expression.trim();
  if (trimmed === "@hourly") return 60 * 60 * 1000;
  if (trimmed === "@daily") return 24 * 60 * 60 * 1000;

  const parts = trimmed.split(/\s+/);
  const minuteField = parts[0] ?? "*";
  if (minuteField === "*") return 60 * 1000;
  const stepMatch = /^\*\/(\d+)$/.exec(minuteField);
  if (stepMatch) {
    const mins = Math.max(1, Number(stepMatch[1]));
    return mins * 60 * 1000;
  }

  return 60 * 60 * 1000;
}

export class CronScheduler implements CronSchedulerLike {
  private readonly jobs = new Map<string, RegisteredCronJob>();
  private started = false;

  schedule(
    name: string,
    expression: string,
    handler: () => Promise<void> | void,
  ): void {
    const existing = this.jobs.get(name);
    if (existing?.timer) {
      clearInterval(existing.timer);
    }

    const job: RegisteredCronJob = { name, expression, handler };
    this.jobs.set(name, job);

    if (this.started) {
      this.startJob(job);
    }
  }

  private startJob(job: RegisteredCronJob): void {
    if (job.timer) return;
    const intervalMs = estimateIntervalMs(job.expression);
    job.timer = setInterval(() => {
      void this.trigger(job.name);
    }, intervalMs);
    if (typeof job.timer.unref === "function") {
      job.timer.unref();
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
      running: Boolean(j.timer),
      lastRunAt: j.lastRunAt,
    }));
  }

  start(): void {
    this.started = true;
    for (const job of this.jobs.values()) {
      this.startJob(job);
    }
  }

  stopAll(): void {
    this.started = false;
    for (const job of this.jobs.values()) {
      if (job.timer) {
        clearInterval(job.timer);
        job.timer = undefined;
      }
    }
  }
}
