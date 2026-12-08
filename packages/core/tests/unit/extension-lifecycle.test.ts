import { describe, expect, it } from "vitest";
import {
  ExtensionCollisionError,
  ExtensionLifecycleTracker,
  ExtensionResourceLedger,
  LIFECYCLE_PHASE_ORDER,
} from "#kernel/lifecycle";

describe("Unified Extension Lifecycle & Resource Ledger", () => {
  it("tracks the canonical 7-phase lifecycle for both modules and plugins", () => {
    const tracker = new ExtensionLifecycleTracker();

    for (const phase of LIFECYCLE_PHASE_ORDER) {
      tracker.setPhase("restaurant", "module", phase);
      expect(tracker.getPhase("restaurant", "module")).toBe(phase);
    }

    tracker.setPhase("@zay/queue-bullmq", "plugin", "ready");
    expect(tracker.listStates()).toHaveLength(2);
    expect(tracker.getPhase("@zay/queue-bullmq", "plugin")).toBe("ready");
  });

  it("rejects route prefix collisions across extensions and releases cleanly on rollback", () => {
    const tracker = new ExtensionLifecycleTracker();

    tracker.claimRoute("admin", "/loyalty", "module:loyalty");
    expect(() => tracker.claimRoute("admin", "/loyalty", "plugin:loyalty-ext")).toThrow(
      ExtensionCollisionError,
    );

    // Same owner re-claiming is idempotent; releasing allows another owner
    expect(() => tracker.claimRoute("admin", "/loyalty", "module:loyalty")).not.toThrow();
    tracker.releaseOwner("module:loyalty");
    expect(() => tracker.claimRoute("admin", "/loyalty", "plugin:loyalty-ext")).not.toThrow();
  });

  it("unwinds tracked resources in strict LIFO order and collects rollback errors", async () => {
    const order: string[] = [];
    const ledger = new ExtensionResourceLedger("module:restaurant");

    ledger.track("route:/admin/restaurant", () => {
      order.push("route");
    });
    ledger.track("link:restaurant_table", () => {
      order.push("link");
      throw new Error("simulated link cleanup error");
    });
    ledger.track("cron:nightly-cleanup", async () => {
      order.push("cron");
    });

    const failures = await ledger.rollbackAll();
    expect(order).toEqual(["cron", "link", "route"]);
    expect(failures).toHaveLength(1);
    expect(failures[0]?.label).toBe("link:restaurant_table");
    expect(ledger.size).toBe(0);
  });
});
