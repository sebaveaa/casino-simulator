import type { CrashRound, RaceRound, RouletteBetResponse } from "@casino/shared";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { FairnessBlock } from "../chicken-road/FairnessBlock";
import { CrashFairness } from "../crash/CrashFairness";
import { RaceFairness } from "../races/RaceFairness";
import { FairnessDetails } from "../roulette/FairnessDetails";
import { fieldsFromParams } from "./params";

afterEach(cleanup);

function renderInRouter(element: ReactNode) {
  const router = createMemoryRouter([{ path: "/", element }]);
  render(<RouterProvider router={router} />);
}

/** The fields the "Verificar" link carries to `/verify`, or null when there is no link. */
function linkFields() {
  const link = screen.queryByRole("link", { name: "Verificar" });
  if (!link) return null;
  const url = new URL(link.getAttribute("href") ?? "", "http://x");
  expect(url.pathname).toBe("/verify");
  return fieldsFromParams(url.searchParams);
}

const HASH = "a".repeat(64);
const fairness = {
  seedPairId: crypto.randomUUID(),
  serverSeedHash: HASH,
  clientSeed: "c",
  nonce: 3,
};

describe("Verificar links in the fairness blocks", () => {
  it("roulette: links the spin with its number and selections", () => {
    const spin: RouletteBetResponse = {
      betId: crypto.randomUUID(),
      result: { number: 17 },
      bets: [{ stake: "100", selection: { type: "straight", number: 17 }, payout: "3600" }],
      stake: "100",
      payout: "3600",
      balance: "1000",
      fairness,
    };
    renderInRouter(<FairnessDetails spin={spin} />);
    expect(linkFields()).toMatchObject({
      game: "roulette",
      pair: fairness.seedPairId,
      serverSeedHash: HASH,
      nonce: "3",
      number: "17",
      bets: "straight:17@100=3600",
    });
  });

  it("Cruza la Calle and Blackjack: link only when the game has a link to give", () => {
    renderInRouter(<FairnessBlock fairness={fairness} verifyHref="/verify?game=blackjack" />);
    expect(linkFields()?.game).toBe("blackjack");
    cleanup();
    renderInRouter(<FairnessBlock fairness={fairness} />);
    expect(linkFields()).toBeNull();
  });

  it("races: links the round once its seed is revealed", () => {
    const round: RaceRound = {
      id: crypto.randomUUID(),
      status: "open",
      opensAt: "2026-12-08T10:00:00.000Z",
      closesAt: "2026-12-08T10:00:30.000Z",
      serverSeedHash: HASH,
    };
    renderInRouter(<RaceFairness round={round} />);
    expect(linkFields()).toBeNull();
    cleanup();
    const resolved: RaceRound = {
      ...round,
      status: "resolved",
      serverSeed: "seed",
      result: { winner: 1, order: [1, 0, 2, 3, 4] },
    };
    renderInRouter(<RaceFairness round={resolved} />);
    expect(screen.getByText("seed")).toBeTruthy();
    expect(linkFields()).toMatchObject({ game: "races", round: round.id, order: "1,0,2,3,4" });
  });

  it("Crash: links the round once it has crashed, instead of the old placeholder", () => {
    const round: CrashRound = {
      id: crypto.randomUUID(),
      status: "closed",
      opensAt: "2026-12-08T10:00:00.000Z",
      closesAt: "2026-12-08T10:00:08.000Z",
      serverSeedHash: HASH,
    };
    renderInRouter(<CrashFairness game="dino-crash" round={round} />);
    expect(linkFields()).toBeNull();
    expect(screen.queryByText(/próximamente/)).toBeNull();
    cleanup();
    const crashed: CrashRound = {
      ...round,
      status: "settled",
      serverSeed: "seed",
      result: { crashHundredths: 150, outcome: "impact" },
    };
    renderInRouter(<CrashFairness game="dino-crash" round={crashed} />);
    expect(linkFields()).toMatchObject({ game: "dino-crash", round: round.id, crash: "150" });
  });
});
