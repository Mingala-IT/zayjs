export interface WorkflowStepOptions {
  /** Max time allowed for a single step invocation attempt before timing out. */
  timeoutMs?: number;
  /** Number of retry attempts after an initial invocation failure (default: 0). */
  maxRetries?: number;
  /** Base backoff delay in ms between retry attempts (default: 50). */
  retryDelayMs?: number;
}

export interface StepResponse<TOutput = unknown, TCompensate = unknown> {
  readonly __brand: "ZayStepResponse";
  output: TOutput;
  compensateInput: TCompensate;
}

export interface WorkflowHookContext {
  workflowName: string;
  runId: string;
  metadata: Record<string, unknown>;
}

export type WorkflowHookHandler<TPayload = unknown> = (
  payload: TPayload,
  ctx: WorkflowHookContext,
) => Promise<void> | void;

export interface StepContext {
  workflowName: string;
  runId: string;
  metadata: Record<string, unknown>;
  emitHook: <TPayload = unknown>(hookName: string, payload: TPayload) => Promise<void>;
}

export interface WorkflowStep<TInput = unknown, TOutput = unknown, TCompensate = unknown> {
  readonly name: string;
  readonly options?: WorkflowStepOptions;
  invoke(
    input: TInput,
    ctx: StepContext,
  ): Promise<StepResponse<TOutput, TCompensate> | TOutput>;
  compensate?(
    compensateInput: TCompensate,
    ctx: StepContext,
  ): Promise<void> | void;
}

export interface WorkflowRunHelper {
  runStep<TInput, TOutput, TCompensate>(
    step: WorkflowStep<TInput, TOutput, TCompensate>,
    input: TInput,
  ): Promise<TOutput>;
  emitHook<TPayload = unknown>(hookName: string, payload: TPayload): Promise<void>;
  readonly runId: string;
  readonly metadata: Record<string, unknown>;
}

export interface WorkflowDefinition<TInput = unknown, TOutput = unknown> {
  readonly name: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readonly steps?: ReadonlyArray<WorkflowStep<any, any, any>>;
  handler: (input: TInput, helper: WorkflowRunHelper) => Promise<TOutput>;
}

export interface WorkflowExecuteOptions {
  /** Resume a previously interrupted execution by skipping already-completed steps. */
  resumeExecutionId?: string;
}

export interface WorkflowResult<TOutput = unknown> {
  runId: string;
  workflowName: string;
  output: TOutput;
  executedSteps: string[];
}

export interface CompensationOutcome {
  stepName: string;
  status: "compensated" | "failed";
  error?: unknown;
}

export interface WorkflowRecoverySummary {
  scanned: number;
  recovered: number;
  failed: number;
  skipped: number;
  executionIds: string[];
}

export class WorkflowExecutionError extends Error {
  readonly workflowName: string;
  readonly runId: string;
  readonly failedStep: string;
  readonly causeError: unknown;
  readonly compensations: CompensationOutcome[];

  constructor(params: {
    workflowName: string;
    runId: string;
    failedStep: string;
    causeError: unknown;
    compensations: CompensationOutcome[];
  }) {
    const baseMessage =
      params.causeError instanceof Error
        ? params.causeError.message
        : String(params.causeError);
    super(
      `Workflow "${params.workflowName}" failed at step "${params.failedStep}": ${baseMessage}`,
    );
    this.name = "WorkflowExecutionError";
    this.workflowName = params.workflowName;
    this.runId = params.runId;
    this.failedStep = params.failedStep;
    this.causeError = params.causeError;
    this.compensations = params.compensations;
  }
}

export interface WorkflowEngineLike {
  registerWorkflow<TInput, TOutput>(workflow: WorkflowDefinition<TInput, TOutput>): void;
  onHook<TPayload = unknown>(hookName: string, handler: WorkflowHookHandler<TPayload>): () => void;
  execute<TInput, TOutput>(
    workflow: WorkflowDefinition<TInput, TOutput>,
    input: TInput,
    metadata?: Record<string, unknown>,
    options?: WorkflowExecuteOptions,
  ): Promise<WorkflowResult<TOutput>>;
  recoverStaleRuns(staleThresholdMs?: number): Promise<WorkflowRecoverySummary>;
}
