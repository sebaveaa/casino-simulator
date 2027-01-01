import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { animate } from "./panorama";
import { Road } from "./Road";
import { WIPE_MS } from "./Scenery";
import { street } from "./street";

vi.mock("./panorama", () => ({
  panorama: () => ({ paint: (fn: (mobile: boolean) => void) => fn(true), destroy: vi.fn() }),
  animate: vi.fn(),
}));
vi.mock("./street", () => ({ street: vi.fn(() => 0), laneX: (n: number) => 86 + 147 * n }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("preserves scenery on reconnect and shows the server hit without motion", () => {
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
  const { container, rerender } = render(<Road view={playing} onStep={onStep} />);
  const lane = screen.getByRole("button", { name: "Cruzar al carril 2" });
  const take = vi.mocked(street).mock.calls.at(-1)?.[2].take;
  expect(container.querySelector(".arcade-wipe")).toBeNull();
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

it("wipes after a round finishes so the next scenery is ready before starting", () => {
  vi.useFakeTimers();
  vi.stubGlobal("Path2D", class {});
  vi.stubGlobal("ResizeObserver", class {});
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  const makeGame = (gameId: string, nonce: number) => ({
    kind: "playing" as const,
    game: {
      gameId,
      stake: "1000",
      lanesCrossed: 0,
      status: "in_progress" as const,
      cashoutAmount: "1000",
      fairness: { seedPairId: gameId, serverSeedHash: "a".repeat(64), clientSeed: "c", nonce },
    },
  });
  // Starts on Caracas on the bet screen; clicking Empezar keeps Caracas without wiping.
  const { container, rerender } = render(<Road view={{ kind: "bet" }} nextNonce={0} />);
  expect(container.querySelector(".arcade-wipe")).toBeNull();
  expect(street).toHaveBeenLastCalledWith(1, true, expect.objectContaining({ step: 0 }));

  rerender(<Road view={makeGame("game-1", 0)} nextNonce={1} />);
  expect(container.querySelector(".arcade-wipe")).toBeNull();
  expect(street).toHaveBeenLastCalledWith(1, true, expect.objectContaining({ step: 0 }));

  // Returning to the bet screen after the game ends triggers the wipe to Sushi right away.
  rerender(<Road view={{ kind: "bet" }} nextNonce={1} />);
  expect(container.querySelector(".arcade-wipe")).toBeTruthy();
  expect(street).toHaveBeenLastCalledWith(1, true, expect.objectContaining({ step: 0 }));

  act(() => {
    vi.advanceTimersByTime(WIPE_MS / 2);
  });
  expect(street).toHaveBeenLastCalledWith(2, true, expect.objectContaining({ step: 0 }));

  act(() => {
    vi.advanceTimersByTime(WIPE_MS / 2);
  });
  expect(container.querySelector(".arcade-wipe")).toBeNull();

  // Starting the next round already on Sushi plays immediately with no wipe.
  rerender(<Road view={makeGame("game-2", 1)} nextNonce={2} />);
  expect(container.querySelector(".arcade-wipe")).toBeNull();
  expect(street).toHaveBeenLastCalledWith(2, true, expect.objectContaining({ step: 0 }));
});
