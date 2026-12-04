import { describe, expect, it } from "vitest";
import { flightProgress, paceOf } from "./stageMotion";

describe("flightProgress", () => {
  it("runs from 0 at 1.00x to 1 at the 20.00x cap", () => {
    expect(flightProgress(100)).toBe(0);
    expect(flightProgress(2000)).toBeCloseTo(1, 10);
  });

  it("rises with the multiplier, faster early on", () => {
    const at = [100, 120, 150, 200, 300, 500, 1000, 2000].map(flightProgress);
    for (let index = 1; index < at.length; index++) {
      expect(at[index]).toBeGreaterThan(at[index - 1] ?? 0);
    }
    // Half of the way is already drawn by about 2x, where most rounds end.
    expect(flightProgress(200)).toBeGreaterThan(0.6);
  });

  it("stays within 0 and 1 for values outside the range", () => {
    expect(flightProgress(50)).toBe(0);
    expect(flightProgress(Number.NaN)).toBe(0);
    expect(flightProgress(5000)).toBeCloseTo(1, 10);
  });
});

describe("paceOf", () => {
  it("speeds up at 2.00x and at 5.00x", () => {
    expect(paceOf(100)).toBe(1);
    expect(paceOf(199)).toBe(1);
    expect(paceOf(200)).toBe(2);
    expect(paceOf(499)).toBe(2);
    expect(paceOf(500)).toBe(3);
    expect(paceOf(2000)).toBe(3);
  });
});
