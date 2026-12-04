import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PlaneStage } from "./PlaneStage";

afterEach(cleanup);

describe("PlaneStage", () => {
  it("renders the plane scene for each phase", () => {
    for (const phase of ["waiting", "flying", "impact", "cap"] as const) {
      const { container, unmount } = render(<PlaneStage phase={phase} hundredths={150} />);
      const scene = container.querySelector(".crash-scene-plane");
      expect(scene?.getAttribute("data-phase")).toBe(phase);
      expect(container.querySelector(".crash-plane")).toBeTruthy();
      expect(container.querySelector(".crash-plane-wing")).toBeTruthy();
      expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
      unmount();
    }
  });

  it("shows the cloud only on a cap", () => {
    const flying = render(<PlaneStage phase="flying" hundredths={150} />);
    expect(flying.container.querySelector(".crash-cloud")).toBeNull();
    cleanup();
    const cap = render(<PlaneStage phase="cap" hundredths={2000} />);
    expect(cap.container.querySelector(".crash-cloud")).toBeTruthy();
  });

  it("climbs the curve with the multiplier: higher, further right, more curve drawn", () => {
    const at = (hundredths: number) => {
      const { container, unmount } = render(<PlaneStage phase="flying" hundredths={hundredths} />);
      const plane = container.querySelector(".crash-plane-pos")?.getAttribute("style") ?? "";
      const curve = container.querySelector(".crash-curve")?.getAttribute("style") ?? "";
      unmount();
      const [, x, y] = /translate\(([\d.]+)px, ([\d.]+)px\)/.exec(plane) ?? [];
      const offset = /stroke-dashoffset:\s*([\d.]+)/.exec(curve)?.[1];
      return { x: Number(x), y: Number(y), offset: Number(offset) };
    };
    const runway = at(100);
    const climbing = at(250);
    expect(runway).toEqual({ x: 24, y: 160, offset: 1 });
    expect(climbing.x).toBeGreaterThan(runway.x);
    expect(climbing.y).toBeLessThan(runway.y);
    expect(climbing.offset).toBeLessThan(1);
    expect(at(2000).offset).toBeCloseTo(0, 3);
  });
});
