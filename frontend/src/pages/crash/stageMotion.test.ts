import { describe, expect, it } from "vitest";
import { climbAt, flightProgress, landingFor, paceOf, skyLayers } from "./stageMotion";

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
    expect(flightProgress(200)).toBeGreaterThan(0.85);
  });

  it("rolls on the runway before lifting off and settles into tracking by 2.5x", () => {
    expect(flightProgress(110)).toBeGreaterThan(0);
    expect(climbAt(flightProgress(110))).toBe(0);
    expect(climbAt(flightProgress(150))).toBeGreaterThan(0.4);
    expect(climbAt(flightProgress(150))).toBeLessThan(0.7);
    expect(climbAt(flightProgress(250))).toBeCloseTo(1, 3);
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

describe("altitude", () => {
  it("chooses a reachable ending at each altitude for either round parity", () => {
    for (const id of ["a", "b"]) {
      const at = (value: number) => landingFor(id, climbAt(flightProgress(value)), value);
      expect(at(100)).toBe("runway");
      expect(at(130)).toBe("runway");
      expect(at(140)).toBe("runway");
      expect(at(150)).toBe(id === "a" ? "water" : "parachute");
      expect(at(175)).toBe(id === "a" ? "water" : "parachute");
      expect(at(250)).toBe("parachute");
      expect(at(1900)).toBe("parachute");
    }
  });
  it("reveals higher layers only as the live multiplier grows", () => {
    for (const [name, from, to] of [
      ["--peaks", 135, 220],
      ["--sunset", 200, 500],
      ["--night", 450, 1100],
      ["--orbit", 650, 1600],
    ] as const) {
      expect(skyLayers(from)[name]).toBe(0);
      expect(skyLayers(to)[name]).toBe(1);
    }
  });
});
