export interface WorkflowStepOptions {
  /** Max time allowed for a single step invocation attempt before timing out. */
  timeoutMs?: number;
  /** Number of retry attempts after an initial invocation failure (default: 0). */
  maxRetries?: number;
  /** Base backoff delay in ms between retry attempts (default: 50). */
  retryDelayMs?: number;
  /** Exponential backoff multiplier applied per retry attempt (default: 2). */
  backoffMultiplier?: number;
  /** Maximum backoff delay cap in ms (default: 30000). */
  maxRetryDelayMs?: number;
  /**
   * Whether a timed-out attempt may be retried (default: false).
   * Timeouts do not guarantee the underlying operation was cancelled, so retrying
   * is opt-in for idempotent steps only.
   */
  retryOnTimeout?: boolean;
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

export interface StepAbortSignal {
  readonly aborted: boolean;
  readonly reason?: unknown;
  addEventListener(type: "abort", listener: () => void, options?: { once?: boolean }): void;
  removeEventListener(type: "abort", listener: () => void): void;
}

export interface StepContext {
  workflowName: string;
  runId: string;
  metadata: Record<string, unknown>;
  /** Abort signal fired if the step exceeds its configured `timeoutMs`. */
  signal?: StepAbortSignal;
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

export interface AnyWorkflowStep {
  readonly name: string;
  readonly options?: WorkflowStepOptions;
  invoke(input: never, ctx: StepContext): Promise<unknown>;
  compensate?(compensateInput: never, ctx: StepContext): Promise<void> | void;
}

export interface WorkflowDefinition<TInput = unknown, TOutput = unknown> {
  readonly name: string;
  /** Optional version identifier stored with execution metadata for safe resume compatibility checks. */
  readonly version?: string;
  readonly steps?: ReadonlyArray<AnyWorkflowStep>;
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

export class WorkflowStepTimeoutError extends Error {
  readonly stepName: string;
  readonly timeoutMs: number;
  readonly timedOut = true;
  /**
   * Explicitly indicates that timing out a Promise race does not guarantee
   * the underlying side effect was cancelled unless the step honors `ctx.signal`.
   */
  readonly cancellationGuaranteed = false;

  constructor(stepName: string, timeoutMs: number) {
    super(
      `Step "${stepName}" timed out after ${timeoutMs}ms (underlying operation cancellation is not guaranteed)`,
    );
    this.name = "WorkflowStepTimeoutError";
    this.stepName = stepName;
    this.timeoutMs = timeoutMs;
  }
}

export class WorkflowPersistenceError extends Error {
  readonly operation: string;
  readonly causeError: unknown;

  constructor(operation: string, causeError: unknown) {
    const detail = causeError instanceof Error ? causeError.message : String(causeError);
    super(`Workflow persistence failed during "${operation}": ${detail}`);
    this.name = "WorkflowPersistenceError";
    this.operation = operation;
    this.causeError = causeError;
  }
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
