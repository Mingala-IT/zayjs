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
  handler: (input: TInput, helper: WorkflowRunHelper) => Promise<TOutput>;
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
  onHook<TPayload = unknown>(hookName: string, handler: WorkflowHookHandler<TPayload>): () => void;
  execute<TInput, TOutput>(
    workflow: WorkflowDefinition<TInput, TOutput>,
    input: TInput,
    metadata?: Record<string, unknown>,
  ): Promise<WorkflowResult<TOutput>>;
}
