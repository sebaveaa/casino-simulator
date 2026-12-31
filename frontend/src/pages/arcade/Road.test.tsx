import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { animate } from "./panorama";
import { Road } from "./Road";
import { street } from "./street";

vi.mock("./panorama", () => ({
  panorama: () => ({ paint: (fn: (mobile: boolean) => void) => fn(true), destroy: vi.fn() }),
  animate: vi.fn(),
}));
vi.mock("./street", () => ({ street: vi.fn(() => 0), laneX: (n: number) => 86 + 147 * n }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("keeps the same game across scenes and shows the server hit without motion", () => {
  vi.stubGlobal("Path2D", class {});
  vi.stubGlobal("ResizeObserver", class {});
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  const gameId = "123e4567-e89b-42d3-a456-426614174000";
  const base = {
    gameId,
    stake: "1000",
    lanesCrossed: 1,
    fairness: { seedPairId: gameId, serverSeedHash: "a".repeat(64), clientSeed: "c", nonce: 3 },
  };
  const playing = {
    kind: "playing",
    game: { ...base, status: "in_progress", cashoutAmount: "1200" },
  } as const;
  const onStep = vi.fn();
  const { rerender } = render(<Road view={playing} onStep={onStep} />);
  const lane = screen.getByRole("button", { name: "Cruzar al carril 2" });
  const take = vi.mocked(street).mock.calls.at(-1)?.[2].take;
  fireEvent.click(screen.getByRole("button", { name: "Sushi de medianoche" }));
  expect(street).toHaveBeenLastCalledWith(
    2,
    true,
    expect.objectContaining({ take, step: 1, hit: 0 }),
  );
  fireEvent.click(lane);
  expect(onStep).toHaveBeenCalledOnce();
  rerender(<Road view={playing} onStep={onStep} disabled />);
  fireEvent.click(lane);
  expect(onStep).toHaveBeenCalledOnce();
  rerender(
    <Road
      view={{ kind: "over", game: { ...base, status: "lost", hitLane: 2, payout: "0" } }}
      onStep={onStep}
    />,
  );
  expect(street).toHaveBeenLastCalledWith(
    2,
    true,
    expect.objectContaining({ take, step: 2, hit: 2 }),
  );
  expect(animate).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: /Cruzar al carril/ })).toBeNull();
});
