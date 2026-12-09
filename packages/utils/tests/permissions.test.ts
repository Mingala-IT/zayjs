import { describe, expect, it } from "vitest";
import { getUserErrorMessage, hasPermissionMatch, matchPermission } from "../src/index.js";

describe("@zay/utils permissions", () => {
  it("matches exact, resource wildcard, and global wildcard permissions", () => {
    expect(matchPermission("*", "orders:write")).toBe(true);
    expect(matchPermission("products:*", "products:read")).toBe(true);
    expect(matchPermission("products:*", "products:write")).toBe(true);
    expect(matchPermission("products:read", "products:read")).toBe(true);

    expect(matchPermission("products:*", "orders:read")).toBe(false);
    expect(matchPermission("products:read", "products:write")).toBe(false);
    expect(matchPermission("", "products:read")).toBe(false);
    expect(matchPermission("products:read", "")).toBe(false);
  });

  it("evaluates permission arrays via hasPermissionMatch", () => {
    expect(hasPermissionMatch(["products:read", "orders:*"], "orders:refund")).toBe(true);
    expect(hasPermissionMatch(["products:read"], "orders:read")).toBe(false);
    expect(hasPermissionMatch([], "products:read")).toBe(false);
  });
});

describe("@zay/utils canonical error code messages", () => {
  it("maps idempotency, bad-request, and remote-query error codes cleanly", () => {
    expect(getUserErrorMessage({ code: "BAD_REQUEST" })).toContain("check your input");
    expect(getUserErrorMessage({ code: "IDEMPOTENCY_KEY_MISMATCH" })).toContain(
      "different parameters",
    );
    expect(getUserErrorMessage({ code: "IDEMPOTENCY_IN_PROGRESS" })).toContain("in progress");
    expect(getUserErrorMessage({ code: "REMOTE_QUERY_LIMIT_EXCEEDED" })).toContain(
      "limit exceeded",
    );
    expect(getUserErrorMessage({ code: "INTERNAL_SERVER_ERROR" })).toContain("on our side");
  });
});
