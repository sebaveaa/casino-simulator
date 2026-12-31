import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { flightPose } from "./PlaneLanding";
import { PlaneStage } from "./PlaneStage";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
describe("PlaneStage", () => {
  it.each(["waiting", "flying", "impact", "cap"] as const)(
    "shows the correct artwork during %s",
    (phase) => {
      const { container } = render(
        <PlaneStage
          roundId="11111111-1111-4111-8111-111111111110"
          phase={phase}
          hundredths={phase === "cap" ? 2000 : 150}
        />,
      );
      const scene = container.querySelector(".crash-scene-plane");
      expect(scene?.getAttribute("data-phase")).toBe(phase);
      expect(scene?.getAttribute("aria-hidden")).toBe("true");
      expect(scene?.querySelector(".crash-plane")).toBeTruthy();
      expect(scene?.getAttribute("data-ending")).toBe(phase === "impact" ? "water" : null);
      expect(Boolean(scene?.querySelector(".crash-cap-burst"))).toBe(phase === "cap");
    },
  );
  it("advances the actor and the scenery with the live multiplier", () => {
    const { container, rerender } = render(
      <PlaneStage roundId="a" phase="flying" hundredths={100} />,
    );
    const travel = () =>
      Number(
        container
          .querySelector<HTMLElement>(".crash-scene")
          ?.style.getPropertyValue("--crash-travel"),
      );
    expect(travel()).toBe(0);
    expect(container.querySelector(".airfield")).toBeTruthy();
    expect(container.querySelector(".landing-gear")).toBeTruthy();
    rerender(<PlaneStage roundId="a" phase="flying" hundredths={500} />);
    expect(container.querySelector(".landing-gear")).toBeNull();
    expect(travel()).toBeGreaterThan(0);
    expect(container.querySelector(".crash-scene")?.getAttribute("data-pace")).toBe("3");
  });
  it.each(["a", "b"])("signals engine failure immediately for round %s", (roundId) => {
    vi.stubGlobal("requestAnimationFrame", vi.fn());
    const { container, rerender } = render(
      <PlaneStage roundId={roundId} phase="flying" hundredths={100} />,
    );
    expect(container.querySelector(".crash-engine-flash")).toBeNull();
    rerender(<PlaneStage roundId={roundId} phase="impact" hundredths={100} />);
    expect(container.querySelector(".crash-engine-flash")).toBeTruthy();
  });
  it("shows a stable parachute on reduced motion without scheduling animation frames", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const raf = vi.fn();
    vi.stubGlobal("requestAnimationFrame", raf);
    const { container } = render(
      <PlaneStage roundId="11111111-1111-4111-8111-11111111111b" phase="impact" hundredths={250} />,
    );
    expect(container.querySelector(".crash-scene")?.getAttribute("data-ending")).toBe("parachute");
    expect(raf).not.toHaveBeenCalled();
    expect(container.querySelector(".crash-engine-flash")).toBeNull();
  });
  it.each(["water", "parachute"] as const)(
    "keeps the plane in the foreground for ending %s",
    (ending) => {
      expect(flightPose(ending, 0)).toEqual({ x: 166, y: 111, tilt: 0, size: 1 });
      for (let frame = 0; frame <= 180; frame++) {
        const pose = flightPose(ending, frame / 60);
        expect(pose.size).toBeGreaterThanOrEqual(ending === "water" ? 1 : 0.85);
        expect(Object.values(pose).every(Number.isFinite)).toBe(true);
      }
    },
  );
});
