import { describe, expect, it } from "vitest";
import {
  CheckConstraintViolationError,
  ConnectionError,
  ForeignKeyViolationError,
  isForeignKeyViolation,
  isPersistenceError,
  isUniqueConstraintViolation,
  NotNullViolationError,
  PersistenceError,
  SerializationFailureError,
  toPersistenceError,
  UniqueConstraintViolationError,
  withPersistenceErrors,
} from "../../src/index.js";

function driverError(code: string, message: string): Error {
  return Object.assign(new Error(message), {
    code,
    constraint: "promotion_code_unique",
    table: "promotion",
    detail: "Key (code)=(SUMMER10) already exists.",
  });
}

describe("toPersistenceError SQLSTATE mapping", () => {
  it.each([
    ["23505", UniqueConstraintViolationError],
    ["23503", ForeignKeyViolationError],
    ["23502", NotNullViolationError],
    ["23514", CheckConstraintViolationError],
    ["40001", SerializationFailureError],
    ["40P01", SerializationFailureError],
  ])("maps SQLSTATE %s to %s and preserves driver metadata", (code, ErrorClass) => {
    const mapped = toPersistenceError(driverError(code, `driver failure ${code}`));

    expect(mapped).toBeInstanceOf(ErrorClass);
    expect(mapped.code).toBe(code);
    expect(mapped.message).toBe(`driver failure ${code}`);
    expect(mapped.constraint).toBe("promotion_code_unique");
    expect(mapped.table).toBe("promotion");
    expect(mapped.detail).toBe("Key (code)=(SUMMER10) already exists.");
    expect(mapped.name).toBe(ErrorClass.name);
  });

  it.each(["08000", "08006", "57P01", "57P03", "ECONNREFUSED", "ETIMEDOUT", "ENOTFOUND"])(
    "maps connection code %s to ConnectionError",
    (code) => {
      const mapped = toPersistenceError(driverError(code, "connection lost"));

      expect(mapped).toBeInstanceOf(ConnectionError);
      expect(mapped.code).toBe(code);
    },
  );

  it("defaults directly constructed connection errors to SQLSTATE 08006", () => {
    expect(new ConnectionError("socket closed").code).toBe("08006");
  });

  it("keeps unknown SQLSTATE codes on the base error without losing the cause", () => {
    const original = driverError("22P02", "invalid input syntax for type integer");

    const mapped = toPersistenceError(original);

    expect(mapped).toBeInstanceOf(PersistenceError);
    expect(mapped.constructor).toBe(PersistenceError);
    expect(mapped.code).toBe("22P02");
    expect(mapped.cause).toBe(original);
  });

  it("wraps non-driver errors with the PERSISTENCE_ERROR fallback code", () => {
    const original = new Error("connection terminated unexpectedly");

    const mapped = toPersistenceError(original);

    expect(mapped).toBeInstanceOf(PersistenceError);
    expect(mapped.code).toBe("PERSISTENCE_ERROR");
    expect(mapped.message).toBe("connection terminated unexpectedly");
    expect(mapped.cause).toBe(original);
  });

  it("wraps thrown strings and opaque values without crashing", () => {
    expect(toPersistenceError("boom")).toMatchObject({
      message: "boom",
      code: "PERSISTENCE_ERROR",
    });
    expect(toPersistenceError({ reason: "opaque" })).toMatchObject({
      message: "Unknown persistence failure",
      code: "PERSISTENCE_ERROR",
    });
    expect(toPersistenceError(undefined).message).toBe("Unknown persistence failure");
  });

  it("passes an existing PersistenceError through unchanged", () => {
    const original = new UniqueConstraintViolationError("duplicate promotion code");

    expect(toPersistenceError(original)).toBe(original);
    expect(original.code).toBe("23505");
  });

  it("unwraps Drizzle-style wrapped errors via error.cause", () => {
    const pgError = driverError("23505", "duplicate key value violates unique constraint");
    const drizzleWrapper = new Error('Failed query: insert into "promotion" ...', {
      cause: pgError,
    });

    const mapped = toPersistenceError(drizzleWrapper);

    expect(mapped).toBeInstanceOf(UniqueConstraintViolationError);
    expect(mapped.code).toBe("23505");
    expect(mapped.constraint).toBe("promotion_code_unique");
    expect(mapped.table).toBe("promotion");
    expect(mapped.cause).toBe(drizzleWrapper);
  });
});

describe("persistence error guards", () => {
  it("narrows typed errors for API error mapping", () => {
    const unique = toPersistenceError(driverError("23505", "duplicate"));
    const foreignKey = toPersistenceError(driverError("23503", "missing parent"));

    expect(isPersistenceError(unique)).toBe(true);
    expect(isUniqueConstraintViolation(unique)).toBe(true);
    expect(isUniqueConstraintViolation(foreignKey)).toBe(false);
    expect(isForeignKeyViolation(foreignKey)).toBe(true);

    expect(isPersistenceError(new Error("plain"))).toBe(false);
    expect(isUniqueConstraintViolation(null)).toBe(false);
  });
});

describe("withPersistenceErrors", () => {
  it("returns successful results untouched", async () => {
    await expect(withPersistenceErrors(async () => "ok")).resolves.toBe("ok");
  });

  it("normalises rejected driver errors", async () => {
    const original = driverError("23503", "insert or update violates foreign key");

    await expect(
      withPersistenceErrors(async () => {
        throw original;
      }),
    ).rejects.toBeInstanceOf(ForeignKeyViolationError);
  });

  it("does not double-wrap domain failures that are already typed", async () => {
    const original = new NotNullViolationError("region id is required");

    const caught = await withPersistenceErrors(async () => {
      throw original;
    }).catch((error: unknown) => error);

    expect(caught).toBe(original);
  });
});
