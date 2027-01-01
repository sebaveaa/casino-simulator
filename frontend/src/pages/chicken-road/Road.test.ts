import { describe, expect, it } from "vitest";
import { chickenX } from "./Road";

describe("chickenX", () => {
  it("places the chicken with the sidewalk and finish widths the stylesheet sets", () => {
    // The widths are CSS variables, so a phone's narrower road keeps the chicken on its lane.
    expect(chickenX(0)).toBe("calc(var(--cr-start-w) / 2)");
    expect(chickenX(7)).toBe("calc(100% - var(--cr-finish-w) / 2)");
    expect(chickenX(1)).toBe(
      "calc(var(--cr-start-w) + 0.5 * (100% - var(--cr-start-w) - var(--cr-finish-w)) / 6)",
    );
    expect(chickenX(6)).toContain("+ 5.5 * ");
  });
});
