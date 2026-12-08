import { defineModule } from "@zay/module-sdk";
import { describe, expect, it, vi } from "vitest";
import { createZayKernel, KernelLifecycleError } from "#kernel/create-kernel";
import { createTestDbClient } from "../helpers/test-db.js";

describe("Kernel Lifecycle State Machine & Startup Rollback", () => {
  it("transitions created -> running -> stopped, rejects concurrent/duplicate start, and makes shutdown idempotent", async () => {
    const dbClient = await createTestDbClient();
    const kernel = await createZayKernel({}, { dbClient, silentNotifications: true });

    expect(kernel.state).toBe("created");
    await kernel.start();
    expect(kernel.state).toBe("running");

    // Duplicate start is rejected
    await expect(kernel.start()).rejects.toThrow(KernelLifecycleError);

    // Concurrent and repeated shutdown calls are idempotent
    await Promise.all([kernel.shutdown(), kernel.shutdown()]);
    expect(kernel.state).toBe("stopped");
    await expect(kernel.shutdown()).resolves.toBeUndefined();

    // Restarting a stopped kernel is rejected
    await expect(kernel.start()).rejects.toThrow(KernelLifecycleError);
  });

  it("rolls back cron and event worker when a custom module onStart() fails, preserving original error", async () => {
    const dbClient = await createTestDbClient();
    const failingModule = defineModule({
      manifest: {
        name: "failing-boot-mod",
        version: "0.1.0",
        distribution: "private",
      },
      register() {},
      async onStart() {
        throw new Error("module database connection refused");
      },
    });

    const kernel = await createZayKernel(
      { modules: [failingModule] },
      { dbClient, silentNotifications: true },
    );

    const stopWorkerSpy = vi.spyOn(kernel.events, "stopWorker");
    const stopCronSpy = vi.spyOn(kernel.cron, "stopAll");

    await expect(kernel.start()).rejects.toThrow("module database connection refused");
    expect(kernel.state).toBe("failed");
    expect(stopWorkerSpy).toHaveBeenCalledTimes(1);
    expect(stopCronSpy).toHaveBeenCalledTimes(1);

    // Failed kernel cannot be restarted, but can still be shut down cleanly
    await expect(kernel.start()).rejects.toThrow(KernelLifecycleError);
    await kernel.shutdown();
    expect(kernel.state).toBe("stopped");
  });
});
