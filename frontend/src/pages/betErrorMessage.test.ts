import { describe, expect, it } from "vitest";
import { ApiError } from "../api";
import { betErrorMessage, RATE_LIMITED_MESSAGE } from "./betErrorMessage";

describe("betErrorMessage", () => {
  it("should_ask_to_wait_when_the_api_answers_too_many_requests", () => {
    const error = new ApiError("too_many_requests", "Too many requests", 429);

    expect(betErrorMessage(error)).toBe("Demasiados intentos. Espera unos segundos.");
    expect(RATE_LIMITED_MESSAGE).toBe("Demasiados intentos. Espera unos segundos.");
  });
});
