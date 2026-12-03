import { generateEntityId, type WorkflowExecutionRepository } from "@zay/db";
import {
  WorkflowExecutionError,
  type CompensationOutcome,
  type StepContext,
  type StepResponse,
  type WorkflowDefinition,
  type WorkflowEngineLike,
  type WorkflowHookContext,
  type WorkflowHookHandler,
  type WorkflowResult,
  type WorkflowRunHelper,
  type WorkflowStep,
} from "@zay/types";

export function stepResponse<TOutput, TCompensate = TOutput>(
  output: TOutput,
  compensateInput?: TCompensate,
): StepResponse<TOutput, TCompensate> {
  return {
    __brand: "ZayStepResponse",
    output,
    compensateInput: (compensateInput === undefined ? output : compensateInput) as TCompensate,
  };
}

function isStepResponse(value: unknown): value is StepResponse<unknown, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    "__brand" in value &&
    (value as { __brand?: unknown }).__brand === "ZayStepResponse"
  );
}

export function createStep<TInput, TOutput, TCompensate = TOutput>(
  name: string,
  invoke: (
    input: TInput,
    ctx: StepContext,
  ) =>
    | Promise<StepResponse<TOutput, TCompensate> | TOutput>
    | StepResponse<TOutput, TCompensate>
    | TOutput,
  compensate?: (compensateInput: TCompensate, ctx: StepContext) => Promise<void> | void,
): WorkflowStep<TInput, TOutput, TCompensate> {
  return {
    name,
    async invoke(input, ctx) {
      return await invoke(input, ctx);
    },
    compensate,
  };
}

export function createWorkflow<TInput, TOutput>(
  name: string,
  handler: (input: TInput, helper: WorkflowRunHelper) => Promise<TOutput>,
): WorkflowDefinition<TInput, TOutput> {
  return { name, handler };
}

interface CompletedStepRecord {
  step: WorkflowStep<unknown, unknown, unknown>;
  compensateInput: unknown;
}

/**
 * Saga Workflow Engine with automatic LIFO compensation rollbacks, plugin hooks,
 * and persistent execution ledger recording.
 */
export class WorkflowEngine implements WorkflowEngineLike {
  private readonly hooks = new Map<string, Set<WorkflowHookHandler<unknown>>>();

  constructor(private readonly executionRepo?: WorkflowExecutionRepository) {}

  onHook<TPayload = unknown>(
    hookName: string,
    handler: WorkflowHookHandler<TPayload>,
  ): () => void {
    const handlers = this.hooks.get(hookName) ?? new Set();
    const wrapped = handler as WorkflowHookHandler<unknown>;
    handlers.add(wrapped);
    this.hooks.set(hookName, handlers);

    return () => {
      handlers.delete(wrapped);
    };
  }

  private async triggerHook(
    hookName: string,
    payload: unknown,
    ctx: WorkflowHookContext,
  ): Promise<void> {
    const handlers = this.hooks.get(hookName);
    if (!handlers || handlers.size === 0) return;

    for (const handler of handlers) {
      await handler(payload, ctx);
    }
  }

  async execute<TInput, TOutput>(
    workflow: WorkflowDefinition<TInput, TOutput>,
    input: TInput,
    metadata: Record<string, unknown> = {},
  ): Promise<WorkflowResult<TOutput>> {
    const runId = generateEntityId("wfr");
    const startedAt = Date.now();
    const completedStack: CompletedStepRecord[] = [];
    const executedSteps: string[] = [];
    let activeStepName = "<workflow>";

    await this.executionRepo
      ?.recordStart({
        id: runId,
        workflowName: workflow.name,
        metadata,
      })
      .catch((err) => {
        console.error("[zay:workflow] Failed to record workflow start:", err);
      });

    const hookCtx: WorkflowHookContext = {
      workflowName: workflow.name,
      runId,
      metadata,
    };

    const emitHook = async <TPayload = unknown>(
      hookName: string,
      payload: TPayload,
    ): Promise<void> => {
      await this.triggerHook(hookName, payload, hookCtx);
    };

    const stepCtx: StepContext = {
      workflowName: workflow.name,
      runId,
      metadata,
      emitHook,
    };

    const helper: WorkflowRunHelper = {
      runId,
      metadata,
      emitHook,
      async runStep<TStepIn, TStepOut, TComp>(
        step: WorkflowStep<TStepIn, TStepOut, TComp>,
        stepInput: TStepIn,
      ): Promise<TStepOut> {
        activeStepName = step.name;
        const raw = await step.invoke(stepInput, stepCtx);
        const output = isStepResponse(raw) ? (raw.output as TStepOut) : raw;
        const compensateInput = isStepResponse(raw) ? raw.compensateInput : raw;

        executedSteps.push(step.name);
        completedStack.push({
          step: step as WorkflowStep<unknown, unknown, unknown>,
          compensateInput,
        });

        return output;
      },
    };

    try {
      await emitHook(`${workflow.name}:before`, input);
      const output = await workflow.handler(input, helper);
      await emitHook(`${workflow.name}:after`, { input, output });

      await this.executionRepo
        ?.recordFinish(runId, {
          status: "completed",
          executedSteps,
          compensations: [],
          errorMessage: null,
          durationMs: Date.now() - startedAt,
        })
        .catch((err) => {
          console.error("[zay:workflow] Failed to record workflow completion:", err);
        });

      return {
        runId,
        workflowName: workflow.name,
        output,
        executedSteps,
      };
    } catch (causeError) {
      const compensations: CompensationOutcome[] = [];

      // Roll back completed steps in strict LIFO order
      for (let i = completedStack.length - 1; i >= 0; i--) {
        const entry = completedStack[i]!;
        if (!entry.step.compensate) continue;

        try {
          await entry.step.compensate(entry.compensateInput, stepCtx);
          compensations.push({
            stepName: entry.step.name,
            status: "compensated",
          });
        } catch (compError) {
          compensations.push({
            stepName: entry.step.name,
            status: "failed",
            error: compError,
          });
        }
      }

      const ledgerStatus =
        compensations.length > 0 &&
        compensations.every((c) => c.status === "compensated")
          ? "compensated"
          : "failed";

      await this.executionRepo
        ?.recordFinish(runId, {
          status: ledgerStatus,
          executedSteps,
          compensations: compensations.map((c) => ({
            stepName: c.stepName,
            status: c.status,
            error:
              c.error instanceof Error
                ? c.error.message
                : c.error !== undefined
                  ? String(c.error)
                  : undefined,
          })),
          errorMessage:
            causeError instanceof Error ? causeError.message : String(causeError),
          durationMs: Date.now() - startedAt,
        })
        .catch((err) => {
          console.error("[zay:workflow] Failed to record workflow failure:", err);
        });

      throw new WorkflowExecutionError({
        workflowName: workflow.name,
        runId,
        failedStep: activeStepName,
        causeError,
        compensations,
      });
    }
  }
}
