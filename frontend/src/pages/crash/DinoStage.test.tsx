import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DinoStage } from "./DinoStage";

afterEach(cleanup);

describe("DinoStage", () => {
  it("renders the Guacharasaurio scene for each phase", () => {
    for (const phase of ["waiting", "flying", "impact", "cap"] as const) {
      const { container, unmount } = render(<DinoStage phase={phase} hundredths={150} />);
      const scene = container.querySelector(".crash-scene-dino");
      expect(scene?.getAttribute("data-phase")).toBe(phase);
      expect(container.querySelector(".guacha")).toBeTruthy();
      // The whole scene is decorative.
      expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
      unmount();
    }
  });

  it("shows the meteor only on impact", () => {
    const flying = render(<DinoStage phase="flying" hundredths={150} />);
    expect(flying.container.querySelector(".crash-meteor")).toBeNull();
    cleanup();
    const impact = render(<DinoStage phase="impact" hundredths={150} />);
    expect(impact.container.querySelector(".crash-meteor")).toBeTruthy();
  });

  it("moves the Guacharasaurio ahead as the multiplier climbs, and speeds up the scenery", () => {
    const at = (hundredths: number) => {
      const { container, unmount } = render(<DinoStage phase="flying" hundredths={hundredths} />);
      const style = container.querySelector(".crash-dino-runner")?.getAttribute("style") ?? "";
      const pace = container.querySelector(".crash-scene-dino")?.getAttribute("data-pace");
      // The character stays its own group inside the runner.
      expect(container.querySelector(".crash-dino-runner .guacha")).toBeTruthy();
      unmount();
      return { x: Number(/translate\(([\d.]+)px/.exec(style)?.[1]), pace };
    };
    const start = at(100);
    const later = at(500);
    expect(start.x).toBe(16);
    expect(later.x).toBeGreaterThan(at(150).x);
    expect(start.pace).toBe("1");
    expect(later.pace).toBe("3");
  });

  it("draws the guacharaca features on the running raptor", () => {
    const { container } = render(<DinoStage phase="flying" hundredths={150} />);
    const figure = container.querySelector(".crash-dino-runner .guacha") as Element;
    for (const part of ["crest", "wattle", "wing", "tail-tips", "teeth", "beak"]) {
      expect(figure.querySelector(`.guacha-${part}`), part).toBeTruthy();
    }
    expect(figure.querySelectorAll(".guacha-leg")).toHaveLength(2);
  });

  it("raises the flag only on a cap", () => {
    const flying = render(<DinoStage phase="flying" hundredths={150} />);
    expect(flying.container.querySelector(".crash-finish")).toBeNull();
    cleanup();
    const cap = render(<DinoStage phase="cap" hundredths={2000} />);
    expect(cap.container.querySelector(".crash-finish")).toBeTruthy();
  });
});
