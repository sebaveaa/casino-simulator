import { hashServerSeed } from "@casino/shared";
import { describe, expect, it } from "vitest";
import {
  verdictOf,
  verifyBlackjack,
  verifyChickenRoad,
  verifyCrash,
  verifyRace,
  verifyRoulette,
} from "./verification";

// The seeds and results the `shared/` tests pin, so the verifier is checked against the exact
// values the server's own code produces.
const SERVER_SEED = "server-seed";
const CLIENT_SEED = "client-seed";

/** The same seed with its last character changed: one byte off. */
const ONE_BYTE_OFF = "server-seeE";

async function pairSeed(nonce: number, serverSeed = SERVER_SEED) {
  return {
    serverSeed,
    serverSeedHash: await hashServerSeed(SERVER_SEED),
    clientSeed: CLIENT_SEED,
    nonce,
  };
}

describe("verdictOf", () => {
  it("matches only when the hash and the recorded result both match", () => {
    expect(verdictOf({ hashMatches: true, resultMatches: true })).toBe("match");
    expect(verdictOf({ hashMatches: false, resultMatches: true })).toBe("mismatch");
    expect(verdictOf({ hashMatches: true, resultMatches: false })).toBe("mismatch");
    expect(verdictOf({ hashMatches: false, resultMatches: null })).toBe("mismatch");
    expect(verdictOf({ hashMatches: true, resultMatches: null })).toBe("unchecked");
  });
});

describe("verifyRoulette", () => {
  it("recomputes the numbers the shared tests pin for nonces 0 to 5", async () => {
    const numbers = [8, 31, 33, 4, 3, 10];
    for (const [nonce, number] of numbers.entries()) {
      const report = await verifyRoulette({ ...(await pairSeed(nonce)), recorded: { number } });
      expect(report).toMatchObject({ hashMatches: true, resultMatches: true, result: { number } });
      expect(verdictOf(report)).toBe("match");
    }
  });

  it("recomputes what each selection of the spin paid", async () => {
    const bets = [
      { selection: { type: "straight", number: 8 } as const, stake: 100n, payout: 3600n },
      { selection: { type: "color", color: "red" } as const, stake: 200n, payout: 0n },
    ];
    const report = await verifyRoulette({ ...(await pairSeed(0)), recorded: { number: 8 }, bets });
    expect(report.payouts).toEqual([3600n, 0n]);
    expect(verdictOf(report)).toBe("match");

    const inflated = bets.map((bet, i) => (i === 1 ? { ...bet, payout: 400n } : bet));
    const lie = await verifyRoulette({
      ...(await pairSeed(0)),
      recorded: { number: 8 },
      bets: inflated,
    });
    expect(lie.resultMatches).toBe(false);
  });

  it("does not match with one byte of the server seed changed", async () => {
    const report = await verifyRoulette({
      ...(await pairSeed(0, ONE_BYTE_OFF)),
      recorded: { number: 8 },
    });
    expect(report.hashMatches).toBe(false);
    expect(verdictOf(report)).toBe("mismatch");
  });

  it("does not match a different recorded number", async () => {
    const report = await verifyRoulette({ ...(await pairSeed(0)), recorded: { number: 9 } });
    expect(report).toMatchObject({ hashMatches: true, resultMatches: false });
  });

  it("leaves the result unchecked when nothing was recorded", async () => {
    const report = await verifyRoulette(await pairSeed(0));
    expect(report).toMatchObject({ resultMatches: null, result: { number: 8 } });
    expect(verdictOf(report)).toBe("unchecked");
  });
});

describe("verifyChickenRoad", () => {
  it("recomputes the roads the shared tests pin and the recorded game on them", async () => {
    // Nonce 0: the car hits lane 3. A game that tried lane 3 lost there.
    const lost = await verifyChickenRoad({
      ...(await pairSeed(0)),
      recorded: { status: "lost", lanesCrossed: 2 },
    });
    expect(lost).toMatchObject({ hashMatches: true, road: { hitLane: 3 }, resultMatches: true });

    // On the same road, cashing out after two lanes is safe and pays 1.50x.
    const cashed = await verifyChickenRoad({
      ...(await pairSeed(0)),
      recorded: { status: "cashed_out", lanesCrossed: 2, payout: 1500n },
      stake: 1000n,
    });
    expect(cashed).toMatchObject({ resultMatches: true, payout: 1500n });

    // Nonce 4: no car at all, so the game reaches the goal.
    const completed = await verifyChickenRoad({
      ...(await pairSeed(4)),
      recorded: { status: "completed", lanesCrossed: 6 },
    });
    expect(completed).toMatchObject({ road: { hitLane: null }, resultMatches: true });
    expect(verdictOf(completed)).toBe("match");
  });

  it("does not match a recorded game the road could not produce", async () => {
    // Nonce 5 hits lane 1: crossing two lanes was impossible.
    const report = await verifyChickenRoad({
      ...(await pairSeed(5)),
      recorded: { status: "cashed_out", lanesCrossed: 2 },
    });
    expect(report).toMatchObject({ road: { hitLane: 1 }, resultMatches: false });
    const wrongPayout = await verifyChickenRoad({
      ...(await pairSeed(0)),
      recorded: { status: "cashed_out", lanesCrossed: 2, payout: 9999n },
      stake: 1000n,
    });
    expect(wrongPayout.resultMatches).toBe(false);
  });

  it("does not match with one byte of the server seed changed", async () => {
    const report = await verifyChickenRoad({
      ...(await pairSeed(0, ONE_BYTE_OFF)),
      recorded: { status: "lost", lanesCrossed: 2 },
    });
    expect(report.hashMatches).toBe(false);
    expect(verdictOf(report)).toBe("mismatch");
  });
});

describe("verifyBlackjack", () => {
  const lost = { playerHands: [[28, 13]], dealerCards: [0, 33] };
  const won = { playerHands: [[35, 14, 1]], dealerCards: [15, 40, 25, 10] };

  it("recomputes the rounds the shared tests pin", async () => {
    const first = await verifyBlackjack({
      ...(await pairSeed(0)),
      cardOffset: 0,
      actions: ["stand"],
      recorded: lost,
    });
    expect(first).toMatchObject({ hashMatches: true, resultMatches: true });
    expect(first.result?.playerHands[0]?.outcome).toBe("lose");

    const second = await verifyBlackjack({
      ...(await pairSeed(2)),
      cardOffset: 0,
      actions: ["hit"],
      recorded: won,
    });
    expect(second.result?.playerHands[0]?.outcome).toBe("win");
    expect(verdictOf(second)).toBe("match");
  });

  it("deals from the round's place in the shoe", async () => {
    const report = await verifyBlackjack({
      ...(await pairSeed(0)),
      cardOffset: 7,
      actions: [],
      recorded: lost,
    });
    expect(report.resultMatches).toBe(false);
  });

  it("reports actions the cards do not allow instead of throwing", async () => {
    const report = await verifyBlackjack({
      ...(await pairSeed(0)),
      cardOffset: 0,
      actions: ["split"],
      recorded: lost,
    });
    expect(report).toMatchObject({ result: null, actionsInvalid: true, resultMatches: false });
  });

  it("does not match with one byte of the server seed changed", async () => {
    const report = await verifyBlackjack({
      ...(await pairSeed(0, ONE_BYTE_OFF)),
      cardOffset: 0,
      actions: ["stand"],
      recorded: lost,
    });
    expect(report.hashMatches).toBe(false);
    expect(verdictOf(report)).toBe("mismatch");
  });
});

describe("verifyRace", () => {
  const round = {
    roundId: "22222222-2222-4222-8222-222222222222",
    serverSeed: "race-server-seed",
  };

  it("recomputes the race order from the seed and the round id", async () => {
    const serverSeedHash = await hashServerSeed(round.serverSeed);
    const recorded = { winner: 3, order: [3, 0, 1, 2, 4] };
    const report = await verifyRace({ ...round, serverSeedHash, recorded });
    expect(report).toMatchObject({ hashMatches: true, resultMatches: true, result: recorded });
    const other = await verifyRace({
      ...round,
      serverSeedHash,
      recorded: { winner: 0, order: [0, 3, 1, 2, 4] },
    });
    expect(other.resultMatches).toBe(false);
  });

  it("does not match with one byte of the server seed changed", async () => {
    const serverSeedHash = await hashServerSeed(round.serverSeed);
    const report = await verifyRace({
      ...round,
      serverSeed: "race-server-seeE",
      serverSeedHash,
      recorded: { winner: 3, order: [3, 0, 1, 2, 4] },
    });
    expect(verdictOf(report)).toBe("mismatch");
  });
});

describe("verifyCrash", () => {
  const round = { roundId: "11111111-1111-1111-1111-111111111111", serverSeed: "a".repeat(64) };

  it("recomputes the impact point of the round the shared tests use", async () => {
    const serverSeedHash = await hashServerSeed(round.serverSeed);
    const recorded = { crashHundredths: 258, outcome: "impact" } as const;
    const report = await verifyCrash({ ...round, serverSeedHash, recorded });
    expect(report).toMatchObject({ hashMatches: true, resultMatches: true, result: recorded });
    const higher = await verifyCrash({
      ...round,
      serverSeedHash,
      recorded: { crashHundredths: 259, outcome: "impact" },
    });
    expect(higher.resultMatches).toBe(false);
  });

  it("does not match with one byte of the server seed changed", async () => {
    const serverSeedHash = await hashServerSeed(round.serverSeed);
    const report = await verifyCrash({
      ...round,
      serverSeed: `${"a".repeat(63)}b`,
      serverSeedHash,
      recorded: { crashHundredths: 258, outcome: "impact" },
    });
    expect(verdictOf(report)).toBe("mismatch");
  });
});
