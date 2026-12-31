import { describe, expect, it } from "vitest";
import { trackProgress } from "./trackMotion";

describe("trackProgress", () => {
  it("maps elapsed time to [0, 1]", () => {
    expect(trackProgress(1000, 1000, 8000)).toBe(0);
    expect(trackProgress(5000, 1000, 8000)).toBe(0.5);
    expect(trackProgress(500, 1000, 8000)).toBe(0);
    expect(trackProgress(99_999, 1000, 8000)).toBe(1);
  });
  it("treats a non-positive duration as finished", () => {
    expect(trackProgress(10, 0, 0)).toBe(1);
  });
});
