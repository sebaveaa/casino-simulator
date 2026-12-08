import { describe, expect, it } from "vitest";
import { ApiError } from "../api";
import { betErrorMessage, keepsIdempotencyKey, RATE_LIMITED_MESSAGE } from "./betErrorMessage";

describe("betErrorMessage", () => {
  it("should_ask_to_wait_when_the_api_answers_too_many_requests", () => {
    const error = new ApiError("too_many_requests", "Too many requests", 429);

    expect(betErrorMessage(error)).toBe("Demasiados intentos. Espera unos segundos.");
    expect(RATE_LIMITED_MESSAGE).toBe("Demasiados intentos. Espera unos segundos.");
  });
});

describe("keepsIdempotencyKey", () => {
  it.each([
    [true, "network"],
    [true, "too_many_requests"],
    [false, "insufficient_funds"],
    [false, "invalid_request"],
  ] as const)("should_return_%s_when_the_error_code_is_%s", (keeps, code) => {
    expect(keepsIdempotencyKey(new ApiError(code, "failed", 0))).toBe(keeps);
  });

  it("should_drop_the_key_when_the_error_is_not_from_the_api", () => {
    expect(keepsIdempotencyKey(new Error("boom"))).toBe(false);
  });
});
