import { describe, expect, it } from "vitest";
import { settlementRetryRequestSchema } from "./backoffice-operations";

describe("settlementRetryRequestSchema", () => {
  it("should_trim_the_reason_when_it_has_surrounding_spaces", () => {
    expect(settlementRetryRequestSchema.parse({ reason: "  Worker stopped  " })).toEqual({
      reason: "Worker stopped",
    });
  });

  it.each([
    ["too_short", "abcd"],
    ["only_spaces", "        "],
    ["too_long", "a".repeat(501)],
    ["has_a_nul_character", "Worker\u0000stopped"],
  ])("should_reject_the_reason_when_it_is_%s", (_, reason) => {
    expect(settlementRetryRequestSchema.safeParse({ reason }).success).toBe(false);
  });

  it("should_accept_the_reason_when_it_has_500_characters", () => {
    expect(settlementRetryRequestSchema.safeParse({ reason: "a".repeat(500) }).success).toBe(true);
  });
});
