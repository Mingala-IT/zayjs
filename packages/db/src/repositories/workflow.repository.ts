import { and, asc, desc, eq, inArray, lte, or, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type {
  WorkflowExecutionDTO,
  WorkflowExecutionStatus,
  WorkflowStepExecutionDTO,
  WorkflowStepStatus,
} from "@zay/types";
import { workflowExecutions, workflowStepExecutions } from "../schemas/platform.js";

export interface RecordWorkflowStartInput {
  id: string;
  workflowName: string;
  metadata?: Record<string, unknown>;
}

export interface RecordWorkflowFinishInput {
  status: WorkflowExecutionStatus;
  executedSteps: string[];
  compensations: Array<{
    stepName: string;
    status: "compensated" | "failed";
    error?: string;
  }>;
  errorMessage?: string | null;
  durationMs: number;
}

export interface RecordStepStartInput {
  id: string;
  executionId: string;
  stepName: string;
  stepIndex: number;
  inputSnapshot?: unknown;
  attempt: number;
}

export interface RecordStepCompleteInput {
  outputSnapshot?: unknown;
  compensateInput?: unknown;
}

export interface WorkflowExecutionRepository {
  recordStart(input: RecordWorkflowStartInput): Promise<void>;
  recordFinish(id: string, input: RecordWorkflowFinishInput): Promise<void>;
  markExecutionStatus(
    id: string,
    status: WorkflowExecutionStatus,
    patch?: { activeStep?: string | null; heartbeatAt?: Date },
  ): Promise<void>;
  recordStepStart(input: RecordStepStartInput): Promise<WorkflowStepExecutionDTO>;
  recordStepComplete(stepId: string, input: RecordStepCompleteInput): Promise<void>;
  recordStepFailed(stepId: string, errorMessage: string): Promise<void>;
  updateStepStatus(
    stepId: string,
    status: WorkflowStepStatus,
    errorMessage?: string | null,
  ): Promise<void>;
  listSteps(executionId: string): Promise<WorkflowStepExecutionDTO[]>;
  listRecoverableRuns(staleBefore: Date, limit?: number): Promise<WorkflowExecutionDTO[]>;
  list(limit?: number): Promise<WorkflowExecutionDTO[]>;
  findById(id: string): Promise<WorkflowExecutionDTO | null>;
}

export class InMemoryWorkflowExecutionRepository implements WorkflowExecutionRepository {
  private readonly items = new Map<string, WorkflowExecutionDTO>();
  private readonly steps = new Map<string, WorkflowStepExecutionDTO>();

  async recordStart(input: RecordWorkflowStartInput): Promise<void> {
    const now = new Date().toISOString();
    this.items.set(input.id, {
      id: input.id,
      workflowName: input.workflowName,
      status: "running",
      activeStep: null,
      lastHeartbeatAt: now,
      executedSteps: [],
      compensations: [],
      errorMessage: null,
      durationMs: null,
      metadata: input.metadata ?? null,
      createdAt: now,
      finishedAt: null,
    });
  }

  async recordFinish(id: string, input: RecordWorkflowFinishInput): Promise<void> {
    const existing = this.items.get(id);
    if (!existing) return;
    const now = new Date().toISOString();
    existing.status = input.status;
    existing.activeStep = null;
    existing.lastHeartbeatAt = now;
    existing.executedSteps = [...input.executedSteps];
    existing.compensations = [...input.compensations];
    existing.errorMessage = input.errorMessage ?? null;
    existing.durationMs = input.durationMs;
    existing.finishedAt = now;
  }

  async markExecutionStatus(
    id: string,
    status: WorkflowExecutionStatus,
    patch?: { activeStep?: string | null; heartbeatAt?: Date },
  ): Promise<void> {
    const existing = this.items.get(id);
    if (!existing) return;
    existing.status = status;
    if (patch?.activeStep !== undefined) existing.activeStep = patch.activeStep;
    existing.lastHeartbeatAt = (patch?.heartbeatAt ?? new Date()).toISOString();
  }

  async recordStepStart(input: RecordStepStartInput): Promise<WorkflowStepExecutionDTO> {
    const now = new Date().toISOString();
    const record: WorkflowStepExecutionDTO = {
      id: input.id,
      executionId: input.executionId,
      stepName: input.stepName,
      stepIndex: input.stepIndex,
      status: "running",
      inputSnapshot: input.inputSnapshot ?? null,
      outputSnapshot: null,
      compensateInput: null,
      attempt: input.attempt,
      errorMessage: null,
      startedAt: this.steps.get(input.id)?.startedAt ?? now,
      finishedAt: null,
    };
    this.steps.set(input.id, record);

    const run = this.items.get(input.executionId);
    if (run) {
      run.activeStep = input.stepName;
      run.lastHeartbeatAt = now;
    }
    return { ...record };
  }

  async recordStepComplete(stepId: string, input: RecordStepCompleteInput): Promise<void> {
    const existing = this.steps.get(stepId);
    if (!existing) return;
    const now = new Date().toISOString();
    existing.status = "completed";
    existing.outputSnapshot = input.outputSnapshot ?? null;
    existing.compensateInput = input.compensateInput ?? null;
    existing.finishedAt = now;

    const run = this.items.get(existing.executionId);
    if (run) {
      run.lastHeartbeatAt = now;
      if (!run.executedSteps.includes(existing.stepName)) {
        run.executedSteps.push(existing.stepName);
      }
    }
  }

  async recordStepFailed(stepId: string, errorMessage: string): Promise<void> {
    const existing = this.steps.get(stepId);
    if (!existing) return;
    const now = new Date().toISOString();
    existing.status = "failed";
    existing.errorMessage = errorMessage;
    existing.finishedAt = now;

    const run = this.items.get(existing.executionId);
    if (run) run.lastHeartbeatAt = now;
  }

  async updateStepStatus(
    stepId: string,
    status: WorkflowStepStatus,
    errorMessage?: string | null,
  ): Promise<void> {
    const existing = this.steps.get(stepId);
    if (!existing) return;
    existing.status = status;
    if (errorMessage !== undefined) existing.errorMessage = errorMessage;
    if (status === "compensated" || status === "comp_failed") {
      existing.finishedAt = new Date().toISOString();
    }
  }

  async listSteps(executionId: string): Promise<WorkflowStepExecutionDTO[]> {
    return Array.from(this.steps.values())
      .filter((s) => s.executionId === executionId)
      .sort((a, b) => a.stepIndex - b.stepIndex)
      .map((s) => ({ ...s }));
  }

  async listRecoverableRuns(
    staleBefore: Date,
    limit = 25,
  ): Promise<WorkflowExecutionDTO[]> {
    const cutoff = staleBefore.getTime();
    return Array.from(this.items.values())
      .filter((run) => {
        if (run.status !== "running" && run.status !== "compensating") return false;
        const ts = new Date(run.lastHeartbeatAt ?? run.createdAt).getTime();
        return ts <= cutoff;
      })
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .slice(0, limit);
  }

  async list(limit = 50): Promise<WorkflowExecutionDTO[]> {
    return Array.from(this.items.values())
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  }

  async findById(id: string): Promise<WorkflowExecutionDTO | null> {
    const run = this.items.get(id);
    if (!run) return null;
    const steps = await this.listSteps(id);
    return { ...run, steps };
  }
}

export class PostgresWorkflowExecutionRepository implements WorkflowExecutionRepository {
  constructor(private readonly db: NodePgDatabase<Record<string, unknown>>) {}

  private toDTO(
    row: typeof workflowExecutions.$inferSelect,
    steps?: WorkflowStepExecutionDTO[],
  ): WorkflowExecutionDTO {
    return {
      id: row.id,
      workflowName: row.workflowName,
      status: row.status as WorkflowExecutionStatus,
      activeStep: row.activeStep ?? null,
      lastHeartbeatAt: row.lastHeartbeatAt ? row.lastHeartbeatAt.toISOString() : null,
      executedSteps: row.executedSteps ?? [],
      compensations: row.compensations ?? [],
      ...(steps ? { steps } : {}),
      errorMessage: row.errorMessage ?? null,
      durationMs: row.durationMs ?? null,
      metadata: row.metadata ?? null,
      createdAt: row.createdAt.toISOString(),
      finishedAt: row.finishedAt ? row.finishedAt.toISOString() : null,
    };
  }

  private toStepDTO(
    row: typeof workflowStepExecutions.$inferSelect,
  ): WorkflowStepExecutionDTO {
    return {
      id: row.id,
      executionId: row.executionId,
      stepName: row.stepName,
      stepIndex: row.stepIndex,
      status: row.status as WorkflowStepStatus,
      inputSnapshot: row.inputSnapshot ?? null,
      outputSnapshot: row.outputSnapshot ?? null,
      compensateInput: row.compensateInput ?? null,
      attempt: row.attempt,
      errorMessage: row.errorMessage ?? null,
      startedAt: row.startedAt.toISOString(),
      finishedAt: row.finishedAt ? row.finishedAt.toISOString() : null,
    };
  }

  async recordStart(input: RecordWorkflowStartInput): Promise<void> {
    await this.db.insert(workflowExecutions).values({
      id: input.id,
      workflowName: input.workflowName,
      status: "running",
      lastHeartbeatAt: new Date(),
      metadata: input.metadata ?? null,
    });
  }

  async recordFinish(id: string, input: RecordWorkflowFinishInput): Promise<void> {
    const now = new Date();
    await this.db
      .update(workflowExecutions)
      .set({
        status: input.status,
        activeStep: null,
        lastHeartbeatAt: now,
        executedSteps: input.executedSteps,
        compensations: input.compensations,
        errorMessage: input.errorMessage ?? null,
        durationMs: input.durationMs,
        finishedAt: now,
      })
      .where(eq(workflowExecutions.id, id));
  }

  async markExecutionStatus(
    id: string,
    status: WorkflowExecutionStatus,
    patch?: { activeStep?: string | null; heartbeatAt?: Date },
  ): Promise<void> {
    await this.db
      .update(workflowExecutions)
      .set({
        status,
        ...(patch?.activeStep !== undefined ? { activeStep: patch.activeStep } : {}),
        lastHeartbeatAt: patch?.heartbeatAt ?? new Date(),
      })
      .where(eq(workflowExecutions.id, id));
  }

  async recordStepStart(input: RecordStepStartInput): Promise<WorkflowStepExecutionDTO> {
    const now = new Date();
    const [row] = await this.db
      .insert(workflowStepExecutions)
      .values({
        id: input.id,
        executionId: input.executionId,
        stepName: input.stepName,
        stepIndex: input.stepIndex,
        status: "running",
        inputSnapshot: input.inputSnapshot ?? null,
        attempt: input.attempt,
        startedAt: now,
      })
      .onConflictDoUpdate({
        target: workflowStepExecutions.id,
        set: {
          status: "running",
          inputSnapshot: input.inputSnapshot ?? null,
          attempt: input.attempt,
          errorMessage: null,
          finishedAt: null,
        },
      })
      .returning();

    await this.db
      .update(workflowExecutions)
      .set({ activeStep: input.stepName, lastHeartbeatAt: now })
      .where(eq(workflowExecutions.id, input.executionId));

    return this.toStepDTO(row!);
  }

  async recordStepComplete(stepId: string, input: RecordStepCompleteInput): Promise<void> {
    const now = new Date();
    const [row] = await this.db
      .update(workflowStepExecutions)
      .set({
        status: "completed",
        outputSnapshot: input.outputSnapshot ?? null,
        compensateInput: input.compensateInput ?? null,
        finishedAt: now,
      })
      .where(eq(workflowStepExecutions.id, stepId))
      .returning();

    if (row) {
      await this.db
        .update(workflowExecutions)
        .set({ lastHeartbeatAt: now })
        .where(eq(workflowExecutions.id, row.executionId));
    }
  }

  async recordStepFailed(stepId: string, errorMessage: string): Promise<void> {
    const now = new Date();
    await this.db
      .update(workflowStepExecutions)
      .set({
        status: "failed",
        errorMessage,
        finishedAt: now,
      })
      .where(eq(workflowStepExecutions.id, stepId));
  }

  async updateStepStatus(
    stepId: string,
    status: WorkflowStepStatus,
    errorMessage?: string | null,
  ): Promise<void> {
    await this.db
      .update(workflowStepExecutions)
      .set({
        status,
        ...(errorMessage !== undefined ? { errorMessage } : {}),
        ...(status === "compensated" || status === "comp_failed"
          ? { finishedAt: new Date() }
          : {}),
      })
      .where(eq(workflowStepExecutions.id, stepId));
  }

  async listSteps(executionId: string): Promise<WorkflowStepExecutionDTO[]> {
    const rows = await this.db
      .select()
      .from(workflowStepExecutions)
      .where(eq(workflowStepExecutions.executionId, executionId))
      .orderBy(asc(workflowStepExecutions.stepIndex));
    return rows.map((r) => this.toStepDTO(r));
  }

  async listRecoverableRuns(
    staleBefore: Date,
    limit = 25,
  ): Promise<WorkflowExecutionDTO[]> {
    const rows = await this.db
      .select()
      .from(workflowExecutions)
      .where(
        and(
          inArray(workflowExecutions.status, ["running", "compensating"]),
          or(
            lte(workflowExecutions.lastHeartbeatAt, staleBefore),
            and(
              sql`${workflowExecutions.lastHeartbeatAt} IS NULL`,
              lte(workflowExecutions.createdAt, staleBefore),
            ),
          ),
        ),
      )
      .orderBy(asc(workflowExecutions.createdAt))
      .limit(limit);
    return rows.map((r) => this.toDTO(r));
  }

  async list(limit = 50): Promise<WorkflowExecutionDTO[]> {
    const rows = await this.db
      .select()
      .from(workflowExecutions)
      .orderBy(desc(workflowExecutions.createdAt))
      .limit(limit);
    return rows.map((r) => this.toDTO(r));
  }

  async findById(id: string): Promise<WorkflowExecutionDTO | null> {
    const rows = await this.db
      .select()
      .from(workflowExecutions)
      .where(eq(workflowExecutions.id, id))
      .limit(1);
    if (!rows[0]) return null;
    const steps = await this.listSteps(id);
    return this.toDTO(rows[0], steps);
  }
}
