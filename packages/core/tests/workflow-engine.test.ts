import { describe, expect, it } from "vitest";
import { WorkflowExecutionError } from "@zay/types";
import {
  createStep,
  createWorkflow,
  stepResponse,
  WorkflowEngine,
} from "../src/workflow/engine.js";

describe("WorkflowEngine (Saga + Compensations + Hooks)", () => {
  it("executes multi-step workflows and emits before, custom, and after hooks", async () => {
    const engine = new WorkflowEngine();
    const trace: string[] = [];

    engine.onHook("completeCart:before", (payload) => {
      trace.push(`before:${(payload as { cartId: string }).cartId}`);
    });
    engine.onHook("orderCreated", (payload) => {
      trace.push(`hook:${(payload as { orderId: string }).orderId}`);
    });
    engine.onHook("completeCart:after", (payload) => {
      const data = payload as { output: { orderId: string } };
      trace.push(`after:${data.output.orderId}`);
    });

    const reserveStep = createStep(
      "reserve-inventory",
      async (cartId: string) => {
        trace.push(`step:reserve:${cartId}`);
        return stepResponse({ reservationId: "res_1" }, "res_1");
      },
      async (reservationId) => {
        trace.push(`compensate:reserve:${reservationId}`);
      },
    );

    const createOrderStep = createStep(
      "create-order",
      async (input: { cartId: string; reservationId: string }, ctx) => {
        trace.push(`step:order:${input.cartId}:${input.reservationId}`);
        const orderId = "ord_100";
        await ctx.emitHook("orderCreated", { orderId });
        return stepResponse({ orderId }, orderId);
      },
      async (orderId) => {
        trace.push(`compensate:order:${orderId}`);
      },
    );

    const completeCartWorkflow = createWorkflow(
      "completeCart",
      async (input: { cartId: string }, helper) => {
        const { reservationId } = await helper.runStep(reserveStep, input.cartId);
        return helper.runStep(createOrderStep, {
          cartId: input.cartId,
          reservationId,
        });
      },
    );

    const result = await engine.execute(completeCartWorkflow, { cartId: "crt_1" });

    expect(result.output).toEqual({ orderId: "ord_100" });
    expect(result.executedSteps).toEqual(["reserve-inventory", "create-order"]);
    expect(trace).toEqual([
      "before:crt_1",
      "step:reserve:crt_1",
      "step:order:crt_1:res_1",
      "hook:ord_100",
      "after:ord_100",
    ]);
  });

  it("rolls back completed steps in strict LIFO order when a downstream step fails", async () => {
    const engine = new WorkflowEngine();
    const compensations: string[] = [];

    const step1 = createStep(
      "lock-inventory",
      async () => stepResponse("inv_lock_1", "inv_lock_1"),
      async (id) => {
        compensations.push(`unlock:${id}`);
      },
    );

    const step2 = createStep(
      "authorize-payment",
      async () => stepResponse("pay_auth_2", "pay_auth_2"),
      async (id) => {
        compensations.push(`void:${id}`);
      },
    );

    const step3 = createStep("persist-order", async () => {
      throw new Error("Simulated DB constraint violation");
    });

    const failingWorkflow = createWorkflow("checkout", async (_input: null, helper) => {
      await helper.runStep(step1, undefined);
      await helper.runStep(step2, undefined);
      await helper.runStep(step3, undefined);
      return "unreachable";
    });

    let caught: unknown;
    try {
      await engine.execute(failingWorkflow, null);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(WorkflowExecutionError);
    const wfError = caught as WorkflowExecutionError;
    expect(wfError.failedStep).toBe("persist-order");
    expect(wfError.compensations).toEqual([
      { stepName: "authorize-payment", status: "compensated" },
      { stepName: "lock-inventory", status: "compensated" },
    ]);
    expect(compensations).toEqual(["void:pay_auth_2", "unlock:inv_lock_1"]);
  });
});
