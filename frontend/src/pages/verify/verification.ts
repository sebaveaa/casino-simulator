import {
  type BlackjackAction,
  type BlackjackResult,
  blackjack,
  type ChickenRoadFinishedGame,
  type ChickenRoadResult,
  type CrashResult,
  chickenRoad,
  computeOutcome,
  computeRoundOutcome,
  createRng,
  hashServerSeed,
  LANE_COUNT,
  type Money,
  type RaceResult,
  type RouletteResult,
  type RouletteSelection,
  resolveRace,
  roulette,
  verifyCrashRound,
} from "@casino/shared";

/**
 * The browser verifier (README §5.3, #15). Every function here recomputes a result with the same
 * pure rules from `shared/` that the server runs, from public data only: it never calls the API.
 * Each report says whether SHA-256 of the revealed server seed is the published hash, and whether
 * the recomputed result is the recorded one (`null` when no recorded result was given).
 */
export type Report = { hashMatches: boolean; resultMatches: boolean | null };

/** "match" needs both checks; any failed check is a "mismatch"; a lone hash is "unchecked". */
export type Verdict = "match" | "mismatch" | "unchecked";

export function verdictOf({ hashMatches, resultMatches }: Report): Verdict {
  if (!hashMatches || resultMatches === false) return "mismatch";
  return resultMatches === null ? "unchecked" : "match";
}

/** A bet drawn from the player's seed pair (README §5.1). */
export type PairSeed = {
  serverSeed: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
};

/** A round with its own seed (README §5.2): the outcome is HMAC-SHA256(serverSeed, roundId). */
export type RoundSeed = { roundId: string; serverSeed: string; serverSeedHash: string };

async function pairRng(seed: PairSeed) {
  const [hash, outcome] = await Promise.all([
    hashServerSeed(seed.serverSeed),
    computeOutcome({ serverSeed: seed.serverSeed, clientSeed: seed.clientSeed, nonce: seed.nonce }),
  ]);
  return { hashMatches: hash === seed.serverSeedHash, rng: createRng(outcome) };
}

/** `null` when nothing was recorded, so the check is skipped rather than failed. */
function compare<T>(recorded: T | undefined, matches: (recorded: T) => boolean): boolean | null {
  return recorded === undefined ? null : matches(recorded);
}

const sameNumbers = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && a.every((value, i) => value === b[i]);

export type RouletteSpinBet = { selection: RouletteSelection; stake: Money; payout?: Money };

/**
 * One number decides every selection of a spin (README §4.2), so the spin is verified once. When
 * the spin's selections are given, each payout is recomputed too and must equal the recorded one.
 */
export async function verifyRoulette(
  input: PairSeed & { recorded?: RouletteResult; bets?: readonly RouletteSpinBet[] },
): Promise<Report & { result: RouletteResult; payouts: Money[] }> {
  const { hashMatches, rng } = await pairRng(input);
  const bets = input.bets ?? [];
  // `resolve` ignores the bet: the draw is the same for any selection.
  const result = roulette.resolve({ stake: 1n, selection: { type: "straight", number: 0 } }, rng);
  const payouts = bets.map((bet) => roulette.payout(bet, result));
  const payoutsMatch = bets.every(
    (bet, i) => bet.payout === undefined || bet.payout === payouts[i],
  );
  const numberMatches = compare(input.recorded, (recorded) => recorded.number === result.number);
  const resultMatches =
    numberMatches === null && !bets.some((bet) => bet.payout !== undefined)
      ? null
      : numberMatches !== false && payoutsMatch;
  return { hashMatches, resultMatches, result, payouts };
}

export type ChickenRoadRecord = {
  status: ChickenRoadFinishedGame["status"];
  lanesCrossed: number;
  payout?: Money;
};

/**
 * Recomputes the road (fixed when the game started) and replays the recorded decision on it: a
 * lost game tried lane `lanesCrossed + 1`; one cashed out or completed stopped at `lanesCrossed`.
 * `outcome` is how that decision ends on the recomputed road.
 */
export async function verifyChickenRoad(
  input: PairSeed & { recorded?: ChickenRoadRecord; stake?: Money },
): Promise<
  Report & {
    road: ChickenRoadResult;
    outcome: { status: ChickenRoadRecord["status"]; lanesCrossed: number } | null;
    payout: Money | null;
  }
> {
  const { hashMatches, rng } = await pairRng(input);
  const road = chickenRoad.resolve({ stake: 0n, cashOutAt: LANE_COUNT }, rng);
  const recorded = input.recorded;
  if (!recorded) return { hashMatches, resultMatches: null, road, outcome: null, payout: null };

  const cashOutAt = recorded.status === "lost" ? recorded.lanesCrossed + 1 : recorded.lanesCrossed;
  const hit = road.hitLane !== null && road.hitLane <= cashOutAt ? road.hitLane : null;
  const outcome =
    hit !== null
      ? { status: "lost" as const, lanesCrossed: hit - 1 }
      : {
          status: cashOutAt === LANE_COUNT ? ("completed" as const) : ("cashed_out" as const),
          lanesCrossed: cashOutAt,
        };
  const payout =
    input.stake === undefined ? null : chickenRoad.payout({ stake: input.stake, cashOutAt }, road);
  const resultMatches =
    outcome.status === recorded.status &&
    outcome.lanesCrossed === recorded.lanesCrossed &&
    (recorded.payout === undefined || payout === null || recorded.payout === payout);
  return { hashMatches, resultMatches, road, outcome, payout };
}

/** The cards of a round as recorded: each of the player's hands, and the dealer's. */
export type BlackjackRecord = { playerHands: number[][]; dealerCards: number[] };

/**
 * Recomputes the round's shoe from the pair (its nonce counts shoes, README §5.1), deals from
 * `cardOffset` and replays the player's actions. Every card must equal the recorded one.
 * `actionsInvalid` means the actions are not legal with these cards, so no round can be replayed.
 */
export async function verifyBlackjack(
  input: PairSeed & {
    cardOffset: number;
    actions: readonly BlackjackAction[];
    recorded?: BlackjackRecord;
  },
): Promise<Report & { result: BlackjackResult | null; actionsInvalid: boolean }> {
  const { hashMatches, rng } = await pairRng(input);
  let result: BlackjackResult;
  try {
    result = blackjack.resolve(
      { stake: 0n, actions: input.actions, cardOffset: input.cardOffset },
      rng,
    );
  } catch {
    const resultMatches = input.recorded === undefined ? null : false;
    return { hashMatches, resultMatches, result: null, actionsInvalid: true };
  }
  const resultMatches = compare(
    input.recorded,
    (recorded) =>
      sameNumbers(recorded.dealerCards, result.dealerCards) &&
      recorded.playerHands.length === result.playerHands.length &&
      recorded.playerHands.every((cards, i) =>
        sameNumbers(cards, result.playerHands[i]?.cards ?? []),
      ),
  );
  return { hashMatches, resultMatches, result, actionsInvalid: false };
}

/** A race is the same for every bettor: its order comes from the round's seed and id. */
export async function verifyRace(
  input: RoundSeed & { recorded?: RaceResult },
): Promise<Report & { result: RaceResult }> {
  const [hash, outcome] = await Promise.all([
    hashServerSeed(input.serverSeed),
    computeRoundOutcome(input.serverSeed, input.roundId),
  ]);
  const result = resolveRace(createRng(outcome));
  const resultMatches = compare(
    input.recorded,
    (recorded) => recorded.winner === result.winner && sameNumbers(recorded.order, result.order),
  );
  return { hashMatches: hash === input.serverSeedHash, resultMatches, result };
}

/** Guacharasaurio and Despegue: the impact point comes from the round's seed and id. */
export async function verifyCrash(
  input: RoundSeed & { recorded?: CrashResult },
): Promise<Report & { result: CrashResult }> {
  const { hashValid, result } = await verifyCrashRound(
    input.serverSeed,
    input.roundId,
    input.serverSeedHash,
  );
  const resultMatches = compare(
    input.recorded,
    (recorded) =>
      recorded.crashHundredths === result.crashHundredths && recorded.outcome === result.outcome,
  );
  return { hashMatches: hashValid, resultMatches, result };
}
