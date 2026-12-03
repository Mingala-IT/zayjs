import { desc, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { WorkflowExecutionDTO, WorkflowExecutionStatus } from "@zay/types";
import { workflowExecutions } from "../schemas/platform.js";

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

export interface WorkflowExecutionRepository {
  recordStart(input: RecordWorkflowStartInput): Promise<void>;
  recordFinish(id: string, input: RecordWorkflowFinishInput): Promise<void>;
  list(limit?: number): Promise<WorkflowExecutionDTO[]>;
  findById(id: string): Promise<WorkflowExecutionDTO | null>;
}

export class InMemoryWorkflowExecutionRepository implements WorkflowExecutionRepository {
  private readonly items = new Map<string, WorkflowExecutionDTO>();

  async recordStart(input: RecordWorkflowStartInput): Promise<void> {
    this.items.set(input.id, {
      id: input.id,
      workflowName: input.workflowName,
      status: "running",
      executedSteps: [],
      compensations: [],
      errorMessage: null,
      durationMs: null,
      metadata: input.metadata ?? null,
      createdAt: new Date().toISOString(),
      finishedAt: null,
    });
  }

  async recordFinish(id: string, input: RecordWorkflowFinishInput): Promise<void> {
    const existing = this.items.get(id);
    if (!existing) return;
    existing.status = input.status;
    existing.executedSteps = [...input.executedSteps];
    existing.compensations = [...input.compensations];
    existing.errorMessage = input.errorMessage ?? null;
    existing.durationMs = input.durationMs;
    existing.finishedAt = new Date().toISOString();
  }

  async list(limit = 50): Promise<WorkflowExecutionDTO[]> {
    return Array.from(this.items.values())
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  }

  async findById(id: string): Promise<WorkflowExecutionDTO | null> {
    return this.items.get(id) ?? null;
  }
}

export class PostgresWorkflowExecutionRepository implements WorkflowExecutionRepository {
  constructor(private readonly db: NodePgDatabase<Record<string, unknown>>) {}

  private toDTO(row: typeof workflowExecutions.$inferSelect): WorkflowExecutionDTO {
    return {
      id: row.id,
      workflowName: row.workflowName,
      status: row.status as WorkflowExecutionStatus,
      executedSteps: row.executedSteps ?? [],
      compensations: row.compensations ?? [],
      errorMessage: row.errorMessage ?? null,
      durationMs: row.durationMs ?? null,
      metadata: row.metadata ?? null,
      createdAt: row.createdAt.toISOString(),
      finishedAt: row.finishedAt ? row.finishedAt.toISOString() : null,
    };
  }

  async recordStart(input: RecordWorkflowStartInput): Promise<void> {
    await this.db.insert(workflowExecutions).values({
      id: input.id,
      workflowName: input.workflowName,
      status: "running",
      metadata: input.metadata ?? null,
    });
  }

  async recordFinish(id: string, input: RecordWorkflowFinishInput): Promise<void> {
    await this.db
      .update(workflowExecutions)
      .set({
        status: input.status,
        executedSteps: input.executedSteps,
        compensations: input.compensations,
        errorMessage: input.errorMessage ?? null,
        durationMs: input.durationMs,
        finishedAt: new Date(),
      })
      .where(eq(workflowExecutions.id, id));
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
    return rows[0] ? this.toDTO(rows[0]) : null;
  }
}
