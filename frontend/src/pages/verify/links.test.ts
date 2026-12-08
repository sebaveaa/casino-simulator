import {
  type BlackjackAction,
  type BlackjackCard,
  type BlackjackSettledHand,
  type ChickenRoadFinishedGame,
  type CrashRound,
  hashServerSeed,
  type RaceRound,
} from "@casino/shared";
import { afterEach, describe, expect, it } from "vitest";
import { type ApiClient, createMockApiClient } from "../../api";
import { findRevealedPair, rememberRevealedPair } from "../fairness/revealedPairs";
import {
  blackjackActionsOf,
  blackjackVerifyHref,
  chickenRoadVerifyHref,
  crashVerifyHref,
  raceVerifyHref,
  rouletteVerifyHref,
} from "./links";
import { fieldsFromParams, parseFields } from "./params";
import { runVerification } from "./run";
import { verdictOf } from "./verification";

afterEach(() => localStorage.clear());

/** Opens a link the way `/verify` does, filling the seed in from the revealed pairs. */
async function verdictOfHref(href: string) {
  const fields = fieldsFromParams(new URL(href, "http://x").searchParams);
  const revealed = fields.pair ? findRevealedPair(fields.pair) : null;
  if (revealed && !fields.serverSeed) fields.serverSeed = revealed.serverSeed;
  const parsed = parseFields(fields);
  if (!parsed.ok) throw new Error(parsed.errors.join(" "));
  return verdictOf((await runVerification(parsed.value)).report);
}

async function reveal(api: ApiClient) {
  rememberRevealedPair((await api.rotateSeedPair()).revealed);
}

describe("verify links", () => {
  it("verifies a roulette spin from its link once the pair is revealed", async () => {
    const api = createMockApiClient();
    const spin = await api.placeRouletteBet(
      {
        bets: [
          { stake: "100", selection: { type: "color", color: "black" } },
          { stake: "50", selection: { type: "dozen", dozen: 1 } },
        ],
      },
      crypto.randomUUID(),
    );
    await reveal(api);
    const href = rouletteVerifyHref(spin);
    expect(href).toContain("bets=");
    expect(await verdictOfHref(href)).toBe("match");
  });

  it("verifies Cruza la Calle games that were lost, cashed out and completed", async () => {
    const api = createMockApiClient({ startingBalance: 10_000_000n });
    const games: ChickenRoadFinishedGame[] = [];
    for (let i = 0; i < 12; i++) {
      const { game } = await api.startChickenRoadGame({ stake: "1000" }, crypto.randomUUID());
      let last = (await api.stepChickenRoadGame({ gameId: game.gameId, lane: 1 })).game;
      // Every other game cashes out after the first lane; the rest walk until hit or the goal.
      if (last.status === "in_progress" && i % 2 === 0) {
        last = (await api.cashOutChickenRoadGame({ gameId: game.gameId })).game;
      }
      for (let lane = 2; last.status === "in_progress"; lane++) {
        last = (await api.stepChickenRoadGame({ gameId: game.gameId, lane })).game;
      }
      games.push(last);
    }
    await reveal(api);
    for (const game of games) {
      expect(await verdictOfHref(chickenRoadVerifyHref(game))).toBe("match");
    }
  });

  it("verifies Blackjack hands dealt one after another from the same shoe", async () => {
    const api = createMockApiClient({ startingBalance: 10_000_000n });
    const hands: BlackjackSettledHand[] = [];
    for (let i = 0; i < 15; i++) {
      let { hand } = await api.startBlackjackHand({ stake: "1000" }, crypto.randomUUID());
      for (let index = 0; hand.status === "player_turn"; index++) {
        // A mix of decisions: split when it can, double sometimes, hit below 15, else stand.
        const total = hand.playerHands[hand.activeHand]?.total.total ?? 0;
        const action: BlackjackAction = hand.canSplit
          ? "split"
          : hand.canDouble && i % 3 === 0
            ? "double"
            : total < 15
              ? "hit"
              : "stand";
        hand = (await api.playBlackjackAction({ handId: hand.handId, action, index })).hand;
      }
      hands.push(hand);
    }
    expect(new Set(hands.map((h) => h.fairness.shoeId)).size).toBe(1);
    expect(hands.some((h) => h.fairness.cardOffset > 0)).toBe(true);
    await reveal(api);
    for (const hand of hands) {
      expect(await verdictOfHref(blackjackVerifyHref(hand))).toBe("match");
    }
  });

  it("rebuilds the Blackjack actions a settled hand needs", () => {
    type Hand = BlackjackSettledHand["playerHands"][number];
    const hand = (ranks: BlackjackCard["rank"][], extra: Partial<Hand> = {}): Hand => ({
      cards: ranks.map((rank) => ({ rank, suit: "spades" })),
      total: { total: 0, soft: false },
      doubled: false,
      outcome: "lose",
      payout: "0",
      ...extra,
    });
    // Only the player's hands matter to the actions.
    const settled = (playerHands: Hand[]) => ({ playerHands }) as unknown as BlackjackSettledHand;

    expect(blackjackActionsOf(settled([hand(["10", "7"])]))).toEqual(["stand"]);
    expect(blackjackActionsOf(settled([hand(["2", "3", "4", "10"])]))).toEqual([
      "hit",
      "hit",
      "stand",
    ]);
    expect(blackjackActionsOf(settled([hand(["10", "6", "K"], { outcome: "bust" })]))).toEqual([
      "hit",
    ]);
    expect(blackjackActionsOf(settled([hand(["5", "6", "10"], { doubled: true })]))).toEqual([
      "double",
    ]);
    expect(
      blackjackActionsOf(settled([hand(["10", "5"], { outcome: "dealer_blackjack" })])),
    ).toEqual([]);
    expect(blackjackActionsOf(settled([hand(["8", "3", "5"]), hand(["8", "9"])]))).toEqual([
      "split",
      "hit",
      "stand",
      "stand",
    ]);
    expect(blackjackActionsOf(settled([hand(["A", "5"]), hand(["A", "K"])]))).toEqual(["split"]);
  });

  it("verifies a race and a Crash round from the round they show", async () => {
    const serverSeed = "race-server-seed";
    const race: RaceRound = {
      id: "22222222-2222-4222-8222-222222222222",
      status: "resolved",
      opensAt: "2026-12-08T10:00:00.000Z",
      closesAt: "2026-12-08T10:00:30.000Z",
      serverSeedHash: await hashServerSeed(serverSeed),
      serverSeed,
      result: { winner: 3, order: [3, 0, 1, 2, 4] },
    };
    expect(await verdictOfHref(raceVerifyHref(race) ?? "")).toBe("match");
    expect(
      raceVerifyHref({ ...race, status: "open", serverSeed: undefined, result: undefined }),
    ).toBeNull();

    const crash: CrashRound = {
      id: "11111111-1111-1111-1111-111111111111",
      status: "settled",
      opensAt: "2026-12-08T10:00:00.000Z",
      closesAt: "2026-12-08T10:00:08.000Z",
      serverSeedHash: await hashServerSeed("a".repeat(64)),
      serverSeed: "a".repeat(64),
      result: { crashHundredths: 258, outcome: "impact" },
    };
    const href = crashVerifyHref("aviator", crash) ?? "";
    expect(href).toContain("game=aviator");
    expect(await verdictOfHref(href)).toBe("match");
  });
});
