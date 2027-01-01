import { cleanup, render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DinoStage } from "./DinoStage";
import { GuacharasaurioFigure, ROAD_SPEED, STRIDE_SECONDS } from "./GuacharasaurioFigure";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
describe("DinoStage", () => {
  it("matches the faster stride to the 90-unit foot stroke during stance", () => {
    expect(STRIDE_SECONDS).toBeCloseTo(0.36);
    expect(ROAD_SPEED * STRIDE_SECONDS * 0.38).toBeCloseTo(90);
  });
  it.each(["waiting", "flying", "impact", "cap"] as const)(
    "shows the correct artwork during %s",
    (phase) => {
      const { container } = render(
        <DinoStage
          roundId="11111111-1111-4111-8111-111111111110"
          phase={phase}
          hundredths={phase === "cap" ? 2000 : 150}
        />,
      );
      const scene = container.querySelector(".crash-scene-dino");
      expect(scene?.getAttribute("data-phase")).toBe(phase);
      expect(scene?.getAttribute("aria-hidden")).toBe("true");
      expect(scene?.querySelector(".guacha")).toBeTruthy();
      expect(scene?.getAttribute("data-ending")).toBe(phase === "impact" ? "shower" : null);
      expect(Boolean(scene?.querySelector(".crash-cap-burst"))).toBe(phase === "cap");
    },
  );
  it("advances the actor and the scenery with the live multiplier", () => {
    const { container, rerender } = render(
      <DinoStage roundId="a" phase="flying" hundredths={100} />,
    );
    const travel = () =>
      Number(
        container
          .querySelector<HTMLElement>(".crash-scene")
          ?.style.getPropertyValue("--crash-travel"),
      );
    expect(travel()).toBe(0);
    rerender(<DinoStage roundId="a" phase="flying" hundredths={150} />);
    expect(travel()).toBeGreaterThan(0.9);
    for (const layer of ["mesas", "foothills", "cacti", "gravel"]) {
      expect(container.querySelector(`.${layer} use`)?.getAttribute("x")).toBe("1000");
    }
    rerender(<DinoStage roundId="a" phase="flying" hundredths={500} />);
    expect(travel()).toBeGreaterThan(0);
    expect(container.querySelector(".crash-scene")?.getAttribute("data-pace")).toBe("3");
  });
  it("keeps the runner articulated from first contact through the resting pose", () => {
    for (const hit of [0, 0.08, 0.19, 0.35, 1.5]) {
      const body = renderToStaticMarkup(
        <GuacharasaurioFigure time={3.91 + hit} hit={hit} running={false} />,
      );
      expect(body).not.toMatch(/scale\(|NaN|Infinity/);
    }
  });
});
