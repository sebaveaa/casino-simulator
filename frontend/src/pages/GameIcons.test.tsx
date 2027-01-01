import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GameArt } from "./GameIcons";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("GameArt", () => {
  it("draws the mini games controller with its bolt, hidden from assistive tech", () => {
    const { container } = render(<GameArt id="mini-games" />);
    const svg = container.querySelector("svg");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    expect(svg?.querySelector(".art-bolt")).not.toBeNull();
  });

  it("uses the racing fox as the decorative lobby medallion and animates on hover", () => {
    vi.stubGlobal(
      "Path2D",
      class {
        ellipse() {}
        roundRect() {}
      },
    );
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const raf = vi.fn(() => 42);
    const caf = vi.fn();
    vi.stubGlobal("requestAnimationFrame", raf);
    vi.stubGlobal("cancelAnimationFrame", caf);
    const ctx = {
      clearRect: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      scale: vi.fn(),
      rotate: vi.fn(),
      beginPath: vi.fn(),
      ellipse: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      fillText: vi.fn(),
      strokeText: vi.fn(),
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    };
    const origGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = vi.fn(
      () => ctx,
    ) as unknown as typeof HTMLCanvasElement.prototype.getContext;
    try {
      const { container } = render(
        <a href="/games/races">
          <GameArt id="races" />
        </a>,
      );
      const canvas = container.querySelector("canvas.race-ticket");
      expect(canvas?.closest('[aria-hidden="true"]')).toBeTruthy();
      const link = container.querySelector("a");
      expect(link).toBeTruthy();
      expect(raf).not.toHaveBeenCalled();
      if (link) {
        fireEvent.mouseEnter(link);
        expect(raf).toHaveBeenCalledTimes(1);
        fireEvent.mouseLeave(link);
        expect(caf).toHaveBeenCalledWith(42);
      }
    } finally {
      HTMLCanvasElement.prototype.getContext = origGetContext;
    }
  });

  it("shows the ace with the card back hidden at rest", () => {
    const { container } = render(<GameArt id="blackjack" />);
    expect(container.querySelector(".art-card")?.textContent).toContain("A");
    expect(container.querySelector(".art-card-back")?.getAttribute("opacity")).toBe("0");
  });
});
