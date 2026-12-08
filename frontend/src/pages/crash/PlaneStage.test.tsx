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
    expect(runway.offset).toBe(1);
    expect(climbing.x).toBeGreaterThan(runway.x);
    expect(climbing.y).toBeLessThan(runway.y);
    expect(climbing.offset).toBeLessThan(1);
    expect(at(2000).offset).toBeCloseTo(0, 3);
  });

  // The plane is drawn 26 left and 16 up of its position, spanning x −29 to 25 and y −16 to 13
  // around it; the scene is 320×180 with rounded corners.
  const placeOf = (style: string) => {
    const [, x, y] = /translate\(([\d.]+)px, ([\d.]+)px\)/.exec(style) ?? [];
    return { x: Number(x), y: Number(y) };
  };

  it("shows the whole plane on the runway before takeoff", () => {
    const { container } = render(<PlaneStage phase="waiting" hundredths={100} />);
    const { x, y } = placeOf(
      container.querySelector(".crash-plane-pos")?.getAttribute("style") ?? "",
    );
    expect(x - 29).toBeGreaterThanOrEqual(12);
    expect(y - 16).toBeGreaterThanOrEqual(0);
    expect(y + 13).toBeLessThanOrEqual(168);
  });

  it("marks where the plane left on an impact and keeps it in the frame, even at 1,01x", () => {
    const { container } = render(<PlaneStage phase="impact" hundredths={101} />);
    const burst = container.querySelector(".crash-burst");
    expect(burst?.getAttribute("transform")).toMatch(/^translate\(\d/);
    const { x, y } = placeOf(
      container.querySelector(".crash-plane-pos")?.getAttribute("style") ?? "",
    );
    expect(x).toBeGreaterThan(60);
    expect(x + 25).toBeLessThanOrEqual(308);
    expect(y - 16).toBeGreaterThanOrEqual(8);
    expect(y).toBeLessThan(110);
  });

  it("keeps the plane clear of the burst and in the frame at any impact multiplier", () => {
    for (const hundredths of [101, 150, 300, 704, 1000, 1500, 1939, 1999]) {
      const { container, unmount } = render(<PlaneStage phase="impact" hundredths={hundredths} />);
      const burst = container.querySelector(".crash-burst")?.getAttribute("transform") ?? "";
      const [, bx, by] = /translate\(([\d.]+) ([\d.]+)\)/.exec(burst) ?? [];
      const { x, y } = placeOf(
        container.querySelector(".crash-plane-pos")?.getAttribute("style") ?? "",
      );
      unmount();
      // The burst reaches 18 units out and the plane, at 70 %, about 20: their centers stay apart.
      expect(Math.hypot(x - Number(bx), y - Number(by)), `at ${hundredths}`).toBeGreaterThan(45);
      expect(x - 20, `at ${hundredths}`).toBeGreaterThanOrEqual(8);
      expect(x + 20, `at ${hundredths}`).toBeLessThanOrEqual(312);
      expect(y - 12, `at ${hundredths}`).toBeGreaterThanOrEqual(8);
      expect(y + 12, `at ${hundredths}`).toBeLessThanOrEqual(160);
    }
  });

  it("draws no burst outside an impact", () => {
    for (const phase of ["waiting", "flying", "cap"] as const) {
      const { container, unmount } = render(<PlaneStage phase={phase} hundredths={150} />);
      expect(container.querySelector(".crash-burst")).toBeNull();
      unmount();
    }
  });
});
