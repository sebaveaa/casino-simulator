import type { Role } from "@casino/shared";
import {
  type AuthResponse,
  type BalanceResponse,
  BLACKJACK_CUT_CARD,
  BLACKJACK_HISTORY_DEFAULT_LIMIT,
  BLACKJACK_HISTORY_MAX_LIMIT,
  type BlackjackAction,
  type BlackjackFairness,
  type BlackjackHand,
  type BlackjackShoe,
  blackjackActionRequestSchema,
  blackjackHandPayout,
  blackjackPayout,
  blackjackStartRequestSchema,
  blackjackWagerCount,
  CHICKEN_ROAD_HISTORY_DEFAULT_LIMIT,
  CHICKEN_ROAD_HISTORY_MAX_LIMIT,
  type ChickenRoadGame,
  CRASH_BETTING_WINDOW_MS,
  CRASH_HISTORY_DEFAULT_LIMIT,
  CRASH_HISTORY_MAX_LIMIT,
  CRASH_INTERMISSION_MS,
  CRASH_MAX_STAKE,
  CRASH_MIN_STAKE,
  type CrashBetRequest,
  type CrashBetResponse,
  type CrashCashoutResponse,
  type CrashCurrentResponse,
  type CrashEvent,
  type CrashGame,
  type CrashHistoryResponse,
  type CrashPlayerBet,
  type CrashResult,
  type CrashRound,
  type CurrentRaceResponse,
  canCashOut,
  chickenRoad,
  chickenRoadPayout,
  chickenRoadStartRequestSchema,
  chickenRoadStepRequestSchema,
  computeOutcome,
  computeRoundOutcome,
  crashPayout,
  crashResultFromOutcome,
  createRng,
  type DepositRequest,
  type DepositResponse,
  describeCard,
  type Fairness,
  handValue,
  hashServerSeed,
  impactAtMs,
  LANE_COUNT,
  type LoginRequest,
  legalActions,
  MAX_MULTIPLIER_HUNDREDTHS,
  multiplierAtHundredths,
  parseAmount,
  playHand,
  type RaceBetRequest,
  type RaceBetResponse,
  type RaceEvent,
  type RaceResult,
  type RaceRound,
  type RegisterRequest,
  type RotateSeedPairResponse,
  type RouletteBetRequest,
  type RouletteBetResponse,
  racePayout,
  resolveRace,
  roulette,
  roundCardCount,
  SHOE_SIZE,
  selectionKey,
  setClientSeedRequestSchema,
  shuffleShoe,
  spinPayouts,
  type Transaction,
  type TransactionHistoryQueryInput,
  type TransactionHistoryResponse,
  toAmount,
  totalStake,
  validateSpin,
} from "@casino/shared";
import { createUnsignedJwt } from "../session/jwt";
import { type ApiClient, ApiError } from "./client";
import {
  buildMockBackofficeActivityDetail,
  buildMockBackofficeActivityList,
  buildMockBackofficeOperations,
  buildMockBackofficeResults,
  buildMockBackofficeRoundDetail,
} from "./mock-backoffice";
import { newUuid } from "./uuid";

export const DEMO_USER_EMAIL = "demo@casino.cloud";
export const DEMO_USER_PASSWORD = "demo-password-123";
export const MOCK_STORAGE_KEY = "casino.mock.state.v1";

const DEMO_USER_ID = "00000000-0000-4000-8000-000000000001";

/** Removes persisted mock state from `localStorage` so the demo starts fresh. */
export function clearMockStorage(): void {
  try {
    localStorage.removeItem(MOCK_STORAGE_KEY);
  } catch {
    // Ignore storage access errors (private browsing / restricted environments).
  }
}

interface PersistedMockState {
  balance: string;
  transactions: Transaction[];
  users: [string, { id: string; password: string; role: Role }][];
  seedPair?: { id: string; serverSeed: string; nextNonce: number };
}

function loadMockState(): PersistedMockState | null {
  try {
    const raw = localStorage.getItem(MOCK_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const obj = parsed as Partial<PersistedMockState>;
    if (typeof obj.balance !== "string" || !/^\d+$/.test(obj.balance)) return null;
    if (!Array.isArray(obj.transactions) || !Array.isArray(obj.users)) return null;
    const seedPair =
      obj.seedPair &&
      typeof obj.seedPair.id === "string" &&
      typeof obj.seedPair.serverSeed === "string" &&
      Number.isSafeInteger(obj.seedPair.nextNonce) &&
      obj.seedPair.nextNonce >= 0
        ? obj.seedPair
        : undefined;
    return {
      balance: obj.balance,
      transactions: obj.transactions,
      users: obj.users,
      seedPair,
    };
  } catch {
    return null;
  }
}

function saveMockState(state: PersistedMockState): void {
  try {
    localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota or storage errors in restricted environments.
  }
}

const STARTING_BALANCE = 100000n;
const TOKEN_LIFETIME_SECONDS = 3600;
const MOCK_CLIENT_SEED = "mock-client-seed";
const DEFAULT_RACE_WINDOW_MS = 15000;
const DEFAULT_RACE_DURATION_MS = 10000;
const DEFAULT_RACE_INTERMISSION_MS = 4000;
const MIN_RACE_STAKE = 100n;
const MAX_RACE_STAKE = 100000n;

/** Random lowercase hex string; a stand-in for seeds and hashes in the mock. */
function randomHex(bytes: number): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

interface MockRound {
  id: string;
  status: RaceRound["status"];
  opensAt: number;
  closesAt: number;
  settlesAt: number | null;
  serverSeed: string;
  serverSeedHash: string;
  result: RaceResult | null;
}

export interface MockRaceOptions {
  /** How long a round accepts bets. Default 30000. */
  windowMs?: number;
  /** Time between the result and the settlement. Default 10000. */
  durationMs?: number;
  /**
   * Pause between a settlement and the next round: the settled round stays current for it, like
   * the backend `RACE_INTERMISSION_SECONDS`. Default 8000.
   */
  intermissionMs?: number;
  /** Delay before the first round opens. Default 0. */
  startDelayMs?: number;
}

/** A stake as an amount, or null when it is not one. */
function stakeAmount(stake: string): bigint | null {
  try {
    return parseAmount(stake);
  } catch {
    return null;
  }
}

/** Same list, compared by value and in order, so key order inside the objects does not matter. */
function sameBets(a: RouletteBetRequest["bets"], b: RouletteBetRequest["bets"]): boolean {
  return (
    a.length === b.length &&
    a.every((item, i) => {
      const other = b[i];
      const stake = stakeAmount(item.stake);
      // A stake that is not an amount never matches, so it cannot replay a saved result.
      return (
        other !== undefined &&
        stake !== null &&
        stake === stakeAmount(other.stake) &&
        selectionKey(item.selection) === selectionKey(other.selection)
      );
    })
  );
}

function never(): never {
  throw new Error("A spin always has at least one bet");
}

/** A fresh seed pair: a random secret server seed, at nonce 0. */
function newSeedPair(clientSeed: string) {
  return { id: newUuid(), serverSeed: randomHex(32), clientSeed, nextNonce: 0 };
}

function sleep(ms: number): Promise<void> {
  return ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve();
}

/** A Chicken Road game as the mock stores it; the road stays inside the mock. */
type MockChickenGame = {
  gameId: string;
  key: string;
  stake: bigint;
  fairness: Fairness;
  hitLane: number | null;
  /** Lanes attempted; in a lost game the last one is the hit lane. */
  lanes: number;
  payout: bigint | null;
};

const conflict = (message: string) => new ApiError("conflict", message, 409);

/**
 * The game as the backend shows it (`backend/games/chicken-road/view.ts`). The in-progress shape
 * never carries `hitLane`.
 */
function chickenView(game: MockChickenGame): ChickenRoadGame {
  const base = { gameId: game.gameId, stake: toAmount(game.stake), fairness: game.fairness };
  if (game.payout === null) {
    return {
      status: "in_progress",
      ...base,
      lanesCrossed: game.lanes,
      cashoutAmount: game.lanes === 0 ? "0" : toAmount(chickenRoadPayout(game.stake, game.lanes)),
    };
  }
  if (game.payout === 0n) {
    return {
      status: "lost",
      ...base,
      lanesCrossed: game.lanes - 1,
      hitLane: game.lanes,
      payout: "0",
    };
  }
  if (game.lanes === LANE_COUNT) {
    return {
      status: "completed",
      ...base,
      lanesCrossed: LANE_COUNT,
      payout: toAmount(game.payout),
    };
  }
  return { status: "cashed_out", ...base, lanesCrossed: game.lanes, payout: toAmount(game.payout) };
}

/** A Blackjack hand as the mock stores it; the shoe stays inside the mock. */
type MockBlackjackHand = {
  handId: string;
  key: string;
  /** The initial stake; a double charges it again. */
  stake: bigint;
  fairness: BlackjackFairness;
  /** The hand's cards, from its first one: its shoe from `fairness.cardOffset` on. */
  shoe: number[];
  actions: BlackjackAction[];
  payout: bigint | null;
};

/**
 * The hand as the backend shows it (`backend/games/blackjack/view.ts`): in progress it carries
 * only the dealer's up card, never the hole card or the shoe.
 */
function blackjackView(hand: MockBlackjackHand): BlackjackHand {
  const state = playHand(hand.shoe, hand.actions);
  const base = { handId: hand.handId, stake: toAmount(hand.stake), fairness: hand.fairness };
  const cardsAndTotal = (cards: number[]) => ({
    cards: cards.map(describeCard),
    total: handValue(cards),
  });
  if (!state.finished) {
    const legal = legalActions(state);
    return {
      status: "player_turn",
      ...base,
      playerHands: state.playerHands.map((h) => ({
        ...cardsAndTotal(h.cards),
        doubled: h.doubled,
      })),
      activeHand: state.active,
      dealerUpCard: describeCard(state.dealerCards[0] as number),
      actionCount: hand.actions.length,
      canDouble: legal.includes("double"),
      canSplit: legal.includes("split"),
    };
  }
  return {
    status: "settled",
    ...base,
    playerHands: state.playerHands.map((h) => {
      const outcome = h.outcome ?? "lose";
      return {
        ...cardsAndTotal(h.cards),
        doubled: h.doubled,
        outcome,
        payout: toAmount(blackjackHandPayout(hand.stake, { doubled: h.doubled, outcome })),
      };
    }),
    dealerCards: state.dealerCards.map(describeCard),
    dealerTotal: handValue(state.dealerCards),
    totalStake: toAmount(hand.stake * blackjackWagerCount(hand.actions)),
    payout: toAmount(hand.payout ?? 0n),
  };
}

/**
 * In-memory `ApiClient` for developing screens without a backend. Roulette spins run the shared
 * rules (`validateSpin`, `roulette.resolve`, `spinPayouts`) over a fixed mock seed pair, so payouts match
 * the real API; only the seeds and persistence are fake.
 *
 * Chicken Road mirrors the backend (#45): one game in progress, the road from `chickenRoad.resolve`
 * over one fixed mock seed pair, replayed starts and steps, a single payout, and lane 6 paid
 * automatically. Unlike the backend, it has no abandonment timer.
 *
 * Roulette, Chicken Road and Blackjack draw from one seed pair, like the backend's per-player pair
 * (README §5.1): each spin, game and shoe takes the next nonce. Rotating it (or setting the client
 * seed) reveals the server seed and starts a new pair at nonce 0; it is refused (409) while a
 * Chicken Road game or a Blackjack hand drawn from the pair is in progress, and it ends the shoe.
 *
 * `chickenRoads` lets tests fix the road: the hit lane (or `null` for none) of each next game, in
 * order. Once it runs out, the seed decides again.
 *
 * Blackjack mirrors the backend (#63, #65): one round in progress, the shoe from `shuffleShoe` over
 * the same mock seed pair, replayed starts and actions by `index`, a split and each double charged
 * once, a natural settled at the start, and a single payout over the hands. It has no abandonment timer. `blackjackShoes` lets
 * tests and screens fix the deal: the stacked shoe of each next hand (player, dealer, player,
 * dealer, then the draws), in order.
 *
 * Like the backend (#66), one shoe lasts across hands until the cut card: it takes one nonce,
 * each hand starts where the one before stopped, and the hand that passes the cut finishes it.
 * Stacked shoes still deal the next hands; their cards count as dealt from the shoe.
 * `blackjackShoeDealt` starts the first shoe with that many cards dealt, to reach the cut quickly.
 */
export function createMockApiClient(
  options: {
    delayMs?: number;
    startingBalance?: bigint;
    persist?: boolean;
    chickenRoads?: (number | null)[];
    blackjackShoes?: number[][];
    blackjackShoeDealt?: number;
    race?: MockRaceOptions;
  } = {},
): ApiClient {
  const delayMs = options.delayMs ?? 0;
  const persist = options.persist ?? false;
  const windowMs = options.race?.windowMs ?? DEFAULT_RACE_WINDOW_MS;
  const durationMs = options.race?.durationMs ?? DEFAULT_RACE_DURATION_MS;
  const intermissionMs = options.race?.intermissionMs ?? DEFAULT_RACE_INTERMISSION_MS;
  const startDelayMs = options.race?.startDelayMs ?? 0;
  const saved = persist ? loadMockState() : null;
  let balance = saved ? BigInt(saved.balance) : (options.startingBalance ?? STARTING_BALANCE);
  const fixedRoads = [...(options.chickenRoads ?? [])];
  const fixedShoes = [...(options.blackjackShoes ?? [])];
  const transactions: Transaction[] = saved ? [...saved.transactions] : [];
  const deposits = new Map<string, DepositResponse>();
  const bets = new Map<string, { request: RouletteBetRequest; response: RouletteBetResponse }>();

  // email -> account. Passwords are kept in plain text: this is a dev-only stand-in.
  const users = new Map<string, { id: string; password: string; role: Role }>(saved?.users ?? []);
  if (!users.has(DEMO_USER_EMAIL)) {
    users.set(DEMO_USER_EMAIL, {
      id: DEMO_USER_ID,
      password: DEMO_USER_PASSWORD,
      role: "operator",
    });
  }

  // The shared active seed pair (roulette, Chicken Road and Blackjack).
  let seedPair = saved?.seedPair
    ? { clientSeed: MOCK_CLIENT_SEED, ...saved.seedPair }
    : newSeedPair(MOCK_CLIENT_SEED);

  function persistNow(): void {
    if (!persist) return;
    saveMockState({
      balance: balance.toString(),
      transactions,
      users: Array.from(users.entries()),
      seedPair,
    });
  }

  const chickenGames: MockChickenGame[] = [];

  function findChickenGame(gameId: string): MockChickenGame {
    const game = chickenGames.find((g) => g.gameId === gameId);
    if (!game) throw new ApiError("not_found", "Chicken Road game not found", 404);
    return game;
  }

  /** Settles a game; a positive payout goes to the balance once, as one `payout` transaction. */
  function settleChicken(game: MockChickenGame, payout: bigint): void {
    game.payout = payout;
    if (payout > 0n) {
      balance += payout;
      record("payout", payout, game.gameId);
    }
  }

  /**
   * Reveals the active pair and starts a new one, as the backend's `rotate`: refused while a game
   * drawn from the pair is in progress, since the revealed seed would tell its outcome.
   */
  async function rotate(clientSeed: string): Promise<RotateSeedPairResponse> {
    const inProgress =
      chickenGames.some((g) => g.payout === null) || blackjackHands.some((h) => h.payout === null);
    if (inProgress) throw conflict("Finish the game in progress before changing the seeds");
    const old = seedPair;
    seedPair = newSeedPair(clientSeed);
    // The shoe was shuffled from the old pair: the next hand opens a new one.
    blackjackShoe = null;
    persistNow();
    return {
      revealed: {
        id: old.id,
        serverSeed: old.serverSeed,
        serverSeedHash: await hashServerSeed(old.serverSeed),
        clientSeed: old.clientSeed,
        revealedAt: new Date().toISOString(),
      },
      active: {
        id: seedPair.id,
        serverSeedHash: await hashServerSeed(seedPair.serverSeed),
        clientSeed: seedPair.clientSeed,
        nextNonce: seedPair.nextNonce,
      },
    };
  }

  const chickenResponse = (game: MockChickenGame) => ({
    game: chickenView(game),
    balance: toAmount(balance),
  });

  // Blackjack hands in the order they started, drawn from the same seed pair.
  const blackjackHands: MockBlackjackHand[] = [];
  // The player's shoe: its cards stay in the mock, like the backend's never leave the server.
  let blackjackShoe: {
    id: string;
    nonce: number;
    cards: number[];
    next: number;
    finished: boolean;
  } | null = null;
  let firstShoeDealt = options.blackjackShoeDealt ?? 0;

  /** The active shoe, or a new one from the next nonce once there is none or it is finished. */
  async function takeShoe() {
    if (blackjackShoe && !blackjackShoe.finished) return blackjackShoe;
    const nonce = seedPair.nextNonce++;
    const seed = { serverSeed: seedPair.serverSeed, clientSeed: seedPair.clientSeed, nonce };
    blackjackShoe = {
      id: newUuid(),
      nonce,
      cards: shuffleShoe(createRng(await computeOutcome(seed))),
      // Below the cut: a hand always starts before it.
      next: Math.min(firstShoeDealt, BLACKJACK_CUT_CARD - 1),
      finished: false,
    };
    firstShoeDealt = 0;
    return blackjackShoe;
  }

  /** How much of the hand's shoe is dealt, as the backend answers it (`shoeOfHand`). */
  function shoeOfHand(hand: MockBlackjackHand): BlackjackShoe | null {
    const shoe = blackjackShoe;
    if (!shoe || shoe.id !== hand.fairness.shoeId) return null;
    const state = playHand(hand.shoe, hand.actions);
    const progress = { shoeId: shoe.id, size: SHOE_SIZE, cutCard: BLACKJACK_CUT_CARD } as const;
    if (!state.finished) {
      return {
        ...progress,
        cardsDealt: hand.fairness.cardOffset + roundCardCount(state),
        reshuffle: false,
      };
    }
    return { ...progress, cardsDealt: shoe.next, reshuffle: shoe.finished };
  }

  function findBlackjackHand(handId: string): MockBlackjackHand {
    const hand = blackjackHands.find((h) => h.handId === handId);
    if (!hand) throw new ApiError("not_found", "Blackjack hand not found", 404);
    return hand;
  }

  /** Settles a finished hand once; a positive payout goes to the balance as one `payout`. */
  function settleBlackjackIfOver(hand: MockBlackjackHand): void {
    const state = playHand(hand.shoe, hand.actions);
    if (!state.finished || hand.payout !== null) return;
    const playerHands = state.playerHands.map((h) => ({
      doubled: h.doubled,
      outcome: h.outcome ?? "lose",
    }));
    hand.payout = blackjackPayout(hand.stake, { playerHands });
    // The shoe moves past the round; passing the cut card finishes it.
    if (blackjackShoe && blackjackShoe.id === hand.fairness.shoeId) {
      blackjackShoe.next = hand.fairness.cardOffset + roundCardCount(state);
      if (blackjackShoe.next >= BLACKJACK_CUT_CARD) blackjackShoe.finished = true;
    }
    if (hand.payout > 0n) {
      balance += hand.payout;
      record("payout", hand.payout, hand.handId);
    }
  }

  const blackjackResponse = (hand: MockBlackjackHand) => ({
    hand: blackjackView(hand),
    balance: toAmount(balance),
    shoe: shoeOfHand(hand),
  });

  const session = (id: string, email: string, role: Role = "player"): AuthResponse => ({
    token: createUnsignedJwt({
      sub: id,
      role,
      exp: Math.floor(Date.now() / 1000) + TOKEN_LIFETIME_SECONDS,
    }),
    user: { id, email, role },
  });

  function record(type: Transaction["type"], amount: bigint, betId: string | null): string {
    const id = newUuid();
    transactions.push({
      id,
      type,
      amount: amount.toString(),
      betId,
      createdAt: new Date().toISOString(),
    });
    persistNow();
    return id;
  }

  // Races: a round state machine driven by timers. Nothing runs until the first race call.
  let raceStarted = false;
  let round: MockRound | null = null;
  // Every round by id, so a past one can still be read (and verified) after the next opens.
  const raceRounds = new Map<string, MockRound>();
  // The player's bet on the current round; at most one per round.
  let myBet: { betId: string; animal: number; stake: bigint; payout: bigint | null } | null = null;
  const raceBets = new Map<string, { request: RaceBetRequest; response: RaceBetResponse }>();
  const listeners = new Set<(event: RaceEvent) => void>();

  const emit = (event: RaceEvent) => {
    for (const listener of [...listeners]) listener(event);
  };

  function viewOf(r: MockRound): RaceRound {
    const base = {
      id: r.id,
      opensAt: new Date(r.opensAt).toISOString(),
      closesAt: new Date(r.closesAt).toISOString(),
      serverSeedHash: r.serverSeedHash,
    };
    if ((r.status === "resolved" || r.status === "settled") && r.result) {
      return {
        ...base,
        status: r.status,
        result: r.result,
        serverSeed: r.serverSeed,
        settlesAt: r.settlesAt ? new Date(r.settlesAt).toISOString() : undefined,
      };
    }
    return { ...base, status: r.status };
  }

  // The transition in flight (hashing and HMAC are async); race calls wait for it.
  let raceReady: Promise<void> = Promise.resolve();
  const schedule = (fn: () => Promise<void> | void, ms: number) =>
    setTimeout(() => {
      raceReady = Promise.resolve(fn());
    }, ms);

  /** Opens a round with the real derivation: the hash is published now, the result comes from the seed. */
  async function openRound() {
    const now = Date.now();
    const serverSeed = randomHex(32);
    const next: MockRound = {
      id: newUuid(),
      status: "open",
      opensAt: now,
      closesAt: now + windowMs,
      settlesAt: null,
      serverSeed,
      serverSeedHash: await hashServerSeed(serverSeed),
      result: null,
    };
    round = next;
    raceRounds.set(next.id, next);
    myBet = null;
    emit({ type: "opened", round: viewOf(next) });
    schedule(closeRound, windowMs);
  }

  async function closeRound() {
    const current = round;
    if (!current) return;
    current.status = "closed";
    emit({ type: "closed", roundId: current.id });
    // Resolution is immediate, as in the backend worker.
    const result = resolveRace(
      createRng(await computeRoundOutcome(current.serverSeed, current.id)),
    );
    current.result = result;
    current.status = "resolved";
    current.settlesAt = Date.now() + durationMs;
    emit({ type: "result", roundId: current.id, result, serverSeed: current.serverSeed });
    schedule(settleRound, durationMs);
  }

  function settleRound() {
    const current = round;
    if (!current?.result) return;
    if (myBet) {
      const payout = myBet.animal === current.result.winner ? racePayout(myBet.stake) : 0n;
      myBet.payout = payout;
      if (payout > 0n) {
        balance += payout;
        record("payout", payout, myBet.betId);
      }
    }
    current.status = "settled";
    emit({ type: "settled", roundId: current.id });
    // Like the backend, the settled round stays current for the intermission, then the next opens.
    schedule(openRound, intermissionMs);
  }

  function ensureRaces() {
    if (raceStarted) return;
    raceStarted = true;
    if (startDelayMs > 0) schedule(openRound, startDelayMs);
    else raceReady = openRound();
  }

  // Crash: one round state machine per game (dino-crash, aviator), driven by timers, each with the
  // real derivation and rules of `shared`, so the screen works with no backend. Nothing runs until
  // the game's first crash call.
  interface MockCrashRound {
    id: string;
    status: CrashRound["status"];
    opensAt: number;
    closesAt: number;
    serverSeed: string;
    serverSeedHash: string;
    /** Set at takeoff; exposed to the view only once the round is resolved. */
    result: CrashResult | null;
  }
  interface MockCrashBet {
    betId: string;
    stake: bigint;
    status: "pending" | "settled";
    cashoutHundredths: number | null;
    payout: bigint | null;
  }
  interface MockCrashGameState {
    started: boolean;
    round: MockCrashRound | null;
    myBet: MockCrashBet | null;
    history: MockCrashRound[];
    listeners: Set<(event: CrashEvent) => void>;
    ready: Promise<void>;
    betKeys: Map<string, CrashBetResponse>;
  }

  const crashStates = new Map<CrashGame, MockCrashGameState>();
  const crashState = (game: CrashGame): MockCrashGameState => {
    let state = crashStates.get(game);
    if (!state) {
      state = {
        started: false,
        round: null,
        myBet: null,
        history: [],
        listeners: new Set(),
        ready: Promise.resolve(),
        betKeys: new Map(),
      };
      crashStates.set(game, state);
    }
    return state;
  };

  const crashEmit = (game: CrashGame, event: CrashEvent) => {
    for (const listener of [...crashState(game).listeners]) listener(event);
  };
  const crashSchedule = (game: CrashGame, fn: () => Promise<void> | void, ms: number) =>
    setTimeout(() => {
      crashState(game).ready = Promise.resolve(fn());
    }, ms);

  function crashViewOf(r: MockCrashRound): CrashRound {
    const base = {
      id: r.id,
      opensAt: new Date(r.opensAt).toISOString(),
      closesAt: new Date(r.closesAt).toISOString(),
      serverSeedHash: r.serverSeedHash,
    };
    if ((r.status === "resolved" || r.status === "settled") && r.result) {
      return { ...base, status: r.status, result: r.result, serverSeed: r.serverSeed };
    }
    return { ...base, status: r.status };
  }

  const crashBetView = (b: MockCrashBet): CrashPlayerBet => ({
    betId: b.betId,
    stake: toAmount(b.stake),
    status: b.status,
    cashoutHundredths: b.cashoutHundredths,
    payout: b.payout === null ? null : toAmount(b.payout),
  });

  async function openCrashRound(game: CrashGame) {
    const state = crashState(game);
    const now = Date.now();
    const serverSeed = randomHex(32);
    const next: MockCrashRound = {
      id: newUuid(),
      status: "open",
      opensAt: now,
      closesAt: now + CRASH_BETTING_WINDOW_MS,
      serverSeed,
      serverSeedHash: await hashServerSeed(serverSeed),
      result: null,
    };
    state.round = next;
    state.myBet = null;
    crashEmit(game, { type: "opened", round: crashViewOf(next) });
    crashSchedule(game, () => takeoffCrash(game), CRASH_BETTING_WINDOW_MS);
  }

  async function takeoffCrash(game: CrashGame) {
    const state = crashState(game);
    const current = state.round;
    if (!current) return;
    current.status = "closed";
    // The impact point is fixed at takeoff from the seed, kept secret until it is reached.
    current.result = crashResultFromOutcome(
      await computeRoundOutcome(current.serverSeed, current.id),
    );
    crashEmit(game, {
      type: "takeoff",
      roundId: current.id,
      startedAt: new Date(current.closesAt).toISOString(),
    });
    crashSchedule(game, () => resolveCrashRound(game), impactAtMs(current.result.crashHundredths));
  }

  function resolveCrashRound(game: CrashGame) {
    const state = crashState(game);
    const current = state.round;
    if (!current?.result) return;
    current.status = "resolved";
    crashEmit(game, {
      type: "impact",
      roundId: current.id,
      result: current.result,
      serverSeed: current.serverSeed,
    });
    crashSchedule(game, () => settleCrashRound(game), 0);
  }

  function settleCrashRound(game: CrashGame) {
    const state = crashState(game);
    const current = state.round;
    if (!current?.result) return;
    const bet = state.myBet;
    // A bet that did not cash out loses on an impact, or is paid 20.00x when the round capped.
    if (bet && bet.status === "pending") {
      if (current.result.outcome === "cap") {
        const payout = crashPayout(bet.stake, MAX_MULTIPLIER_HUNDREDTHS);
        bet.status = "settled";
        bet.cashoutHundredths = MAX_MULTIPLIER_HUNDREDTHS;
        bet.payout = payout;
        balance += payout;
        record("payout", payout, bet.betId);
      } else {
        bet.status = "settled";
        bet.payout = 0n;
      }
    }
    current.status = "settled";
    state.history.push(current);
    crashEmit(game, { type: "settled", roundId: current.id });
    crashSchedule(game, () => openCrashRound(game), CRASH_INTERMISSION_MS);
  }

  function ensureCrash(game: CrashGame) {
    const state = crashState(game);
    if (state.started) return;
    state.started = true;
    state.ready = openCrashRound(game);
  }

  return {
    isDemo: true,
    async getBackofficeResults(date: string) {
      await sleep(delayMs);
      return buildMockBackofficeResults(date, transactions);
    },
    async listBackofficeActivity(query) {
      await sleep(delayMs);
      return buildMockBackofficeActivityList(query, transactions);
    },
    async getBackofficeActivity(id: string) {
      await sleep(delayMs);
      const detail = buildMockBackofficeActivityDetail(id, transactions);
      if (!detail) throw new ApiError("not_found", "Activity not found", 404);
      return detail;
    },
    async getBackofficeOperations() {
      await sleep(delayMs);
      return buildMockBackofficeOperations(transactions);
    },
    async getBackofficeRound(id: string) {
      await sleep(delayMs);
      const detail = buildMockBackofficeRoundDetail(id);
      if (!detail) throw new ApiError("not_found", "Round not found", 404);
      return detail;
    },
    async register(body: RegisterRequest) {
      await sleep(delayMs);
      const email = body.email.trim().toLowerCase();
      if (users.has(email)) {
        throw new ApiError("conflict", "An account with this email already exists", 409);
      }
      const id = newUuid();
      users.set(email, { id, password: body.password, role: "player" });
      persistNow();
      return session(id, email, "player");
    },
    async login(body: LoginRequest) {
      await sleep(delayMs);
      const email = body.email.trim().toLowerCase();
      const user = users.get(email);
      if (!user || user.password !== body.password) {
        throw new ApiError("unauthorized", "Invalid email or password", 401);
      }
      return session(user.id, email, user.role);
    },
    async getBalance(): Promise<BalanceResponse> {
      await sleep(delayMs);
      return { balance: toAmount(balance) };
    },
    async deposit(body: DepositRequest, idempotencyKey: string): Promise<DepositResponse> {
      await sleep(delayMs);
      const previous = deposits.get(idempotencyKey);
      if (previous) return previous;
      const amount = parseAmount(body.amount);
      balance += amount;
      const response = {
        transactionId: record("deposit", amount, null),
        balance: toAmount(balance),
      };
      deposits.set(idempotencyKey, response);
      return response;
    },
    async listTransactions(
      query: TransactionHistoryQueryInput = {},
    ): Promise<TransactionHistoryResponse> {
      await sleep(delayMs);
      const limit = Number(query.limit ?? 20);
      const newestFirst = [...transactions].reverse();
      const after = query.cursor ? newestFirst.findIndex((t) => t.id === query.cursor) : -1;
      const items = newestFirst.slice(after + 1, after + 1 + limit);
      const last = items.at(-1);
      const hasMore = last !== undefined && after + 1 + limit < newestFirst.length;
      return { items, nextCursor: hasMore ? last.id : null };
    },
    async placeRouletteBet(
      body: RouletteBetRequest,
      idempotencyKey: string,
    ): Promise<RouletteBetResponse> {
      await sleep(delayMs);
      const previous = bets.get(idempotencyKey);
      if (previous) {
        // Same as the backend: a key reused with another list is refused, not replayed.
        if (!sameBets(previous.request.bets, body.bets)) {
          throw new ApiError(
            "conflict",
            "Idempotency-Key was already used for a different bet",
            409,
          );
        }
        return { ...previous.response, balance: toAmount(balance) };
      }
      const spin = body.bets.map(({ stake, selection }) => ({
        stake: parseAmount(stake),
        selection,
      }));
      if (!validateSpin(spin)) {
        throw new ApiError("invalid_request", "Invalid roulette bet", 400);
      }
      const stake = totalStake(spin);
      if (stake > balance) {
        throw new ApiError("insufficient_funds", "Insufficient funds", 422);
      }
      const nonce = seedPair.nextNonce++;
      const seed = {
        serverSeed: seedPair.serverSeed,
        clientSeed: seedPair.clientSeed,
        nonce,
      };
      const result = roulette.resolve(spin[0] ?? never(), createRng(await computeOutcome(seed)));
      const { payouts, total: payout } = spinPayouts(spin, result);
      const betId = newUuid();
      balance -= stake;
      record("bet", -stake, betId);
      if (payout > 0n) {
        balance += payout;
        record("payout", payout, betId);
      }
      persistNow();
      const response: RouletteBetResponse = {
        betId,
        result,
        bets: body.bets.map((item, i) => ({ ...item, payout: toAmount(payouts[i] ?? 0n) })),
        stake: toAmount(stake),
        payout: toAmount(payout),
        balance: toAmount(balance),
        fairness: {
          seedPairId: seedPair.id,
          serverSeedHash: await hashServerSeed(seed.serverSeed),
          clientSeed: seed.clientSeed,
          nonce: seed.nonce,
        },
      };
      bets.set(idempotencyKey, { request: body, response });
      return response;
    },
    async getCurrentRace(): Promise<CurrentRaceResponse> {
      ensureRaces();
      await raceReady;
      await sleep(delayMs);
      return {
        round: round ? viewOf(round) : null,
        myBet: myBet
          ? {
              animal: myBet.animal,
              stake: toAmount(myBet.stake),
              payout: myBet.payout === null ? null : toAmount(myBet.payout),
            }
          : null,
        now: new Date().toISOString(),
        limits: { minStake: toAmount(MIN_RACE_STAKE), maxStake: toAmount(MAX_RACE_STAKE) },
        raceDurationMs: durationMs,
      };
    },
    async placeRaceBet(body: RaceBetRequest, idempotencyKey: string): Promise<RaceBetResponse> {
      ensureRaces();
      await raceReady;
      await sleep(delayMs);
      const previous = raceBets.get(idempotencyKey);
      if (previous) {
        if (
          previous.request.roundId !== body.roundId ||
          previous.request.animal !== body.animal ||
          stakeAmount(previous.request.stake) !== stakeAmount(body.stake)
        ) {
          throw new ApiError(
            "conflict",
            "Idempotency-Key was already used for a different bet",
            409,
          );
        }
        return { ...previous.response, balance: toAmount(balance) };
      }
      const stake = stakeAmount(body.stake);
      if (
        stake === null ||
        stake < MIN_RACE_STAKE ||
        stake > MAX_RACE_STAKE ||
        !Number.isInteger(body.animal) ||
        body.animal < 0 ||
        body.animal > 4
      ) {
        throw new ApiError("invalid_request", "Invalid race bet", 400);
      }
      if (
        !round ||
        round.id !== body.roundId ||
        round.status !== "open" ||
        Date.now() >= round.closesAt
      ) {
        throw new ApiError("invalid_request", "The round is not open for bets", 400);
      }
      if (myBet) {
        throw new ApiError("conflict", "You already placed a bet in this round", 409);
      }
      if (stake > balance) {
        throw new ApiError("insufficient_funds", "Insufficient funds", 422);
      }
      const betId = newUuid();
      balance -= stake;
      record("bet", -stake, betId);
      myBet = { betId, animal: body.animal, stake, payout: null };
      const response: RaceBetResponse = {
        betId,
        roundId: round.id,
        animal: body.animal,
        stake: toAmount(stake),
        balance: toAmount(balance),
      };
      raceBets.set(idempotencyKey, { request: body, response });
      return response;
    },
    async getRaceRound(roundId: string): Promise<RaceRound> {
      await raceReady;
      await sleep(delayMs);
      const found = raceRounds.get(roundId);
      if (!found) throw new ApiError("not_found", "Round not found", 404);
      return viewOf(found);
    },
    watchRaces(onEvent, onStatus) {
      listeners.add(onEvent);
      ensureRaces();
      onStatus?.("connected");
      return () => {
        listeners.delete(onEvent);
      };
    },
    async getSeedPair() {
      await sleep(delayMs);
      return {
        id: seedPair.id,
        serverSeedHash: await hashServerSeed(seedPair.serverSeed),
        clientSeed: seedPair.clientSeed,
        nextNonce: seedPair.nextNonce,
      };
    },
    async setClientSeed(body) {
      await sleep(delayMs);
      const parsed = setClientSeedRequestSchema.safeParse(body);
      if (!parsed.success) throw new ApiError("invalid_request", "Invalid client seed", 400);
      return rotate(parsed.data.clientSeed);
    },
    async rotateSeedPair() {
      await sleep(delayMs);
      return rotate(seedPair.clientSeed);
    },
    async startChickenRoadGame(body, idempotencyKey) {
      await sleep(delayMs);
      const parsed = chickenRoadStartRequestSchema.safeParse(body);
      if (!parsed.success) {
        throw new ApiError("invalid_request", "Stake must be between 10 and 500 credits", 400);
      }
      const stake = parseAmount(parsed.data.stake);

      // A retry returns the game as it is now, like the backend.
      const previous = chickenGames.find((g) => g.key === idempotencyKey);
      if (previous) {
        if (previous.stake !== stake) {
          throw conflict("Idempotency-Key was already used for a different stake");
        }
        const game = chickenView(previous);
        if (game.status !== "in_progress")
          throw conflict("This Chicken Road game already finished");
        return { game, balance: toAmount(balance) };
      }
      if (chickenGames.some((g) => g.payout === null)) {
        throw conflict("A Chicken Road game is already in progress");
      }
      if (stake > balance) throw new ApiError("insufficient_funds", "Insufficient funds", 422);

      const nonce = seedPair.nextNonce++;
      const seed = { serverSeed: seedPair.serverSeed, clientSeed: seedPair.clientSeed, nonce };
      const road = chickenRoad.resolve(
        { stake, cashOutAt: LANE_COUNT },
        createRng(await computeOutcome(seed)),
      );
      const game: MockChickenGame = {
        gameId: newUuid(),
        key: idempotencyKey,
        stake,
        fairness: {
          seedPairId: seedPair.id,
          serverSeedHash: await hashServerSeed(seedPair.serverSeed),
          clientSeed: seedPair.clientSeed,
          nonce,
        },
        hitLane: fixedRoads.length > 0 ? (fixedRoads.shift() ?? null) : road.hitLane,
        lanes: 0,
        payout: null,
      };
      chickenGames.push(game);
      balance -= stake;
      record("bet", -stake, game.gameId);
      const view = chickenView(game);
      if (view.status !== "in_progress") throw new Error("a new game is in progress");
      return { game: view, balance: toAmount(balance) };
    },
    async stepChickenRoadGame(body) {
      await sleep(delayMs);
      const parsed = chickenRoadStepRequestSchema.safeParse(body);
      if (!parsed.success) throw new ApiError("invalid_request", "Invalid step", 400);
      const { gameId, lane } = parsed.data;
      const game = findChickenGame(gameId);

      // A lane already played replays the game as it is now.
      if (lane <= game.lanes) return chickenResponse(game);
      if (game.payout !== null) {
        throw conflict(
          game.payout === 0n
            ? "This Chicken Road game was lost"
            : "This Chicken Road game already finished",
        );
      }
      if (lane !== game.lanes + 1) throw conflict(`The next lane to cross is ${game.lanes + 1}`);

      game.lanes = lane;
      if (game.hitLane === lane) settleChicken(game, 0n);
      else if (lane === LANE_COUNT) settleChicken(game, chickenRoadPayout(game.stake, LANE_COUNT));
      return chickenResponse(game);
    },
    async cashOutChickenRoadGame(body) {
      await sleep(delayMs);
      const game = findChickenGame(body.gameId);
      const view = chickenView(game);
      if (view.status === "cashed_out" || view.status === "completed") {
        return { game: view, balance: toAmount(balance) };
      }
      if (view.status === "lost") throw conflict("This Chicken Road game was lost");
      if (game.lanes === 0) throw conflict("Cross at least one lane before cashing out");
      settleChicken(game, chickenRoadPayout(game.stake, game.lanes));
      const paid = chickenView(game);
      if (paid.status !== "cashed_out") throw new Error("a cashed-out game is paid");
      return { game: paid, balance: toAmount(balance) };
    },
    async getCurrentChickenRoadGame() {
      await sleep(delayMs);
      const game = chickenGames.find((g) => g.payout === null);
      const view = game ? chickenView(game) : null;
      return { game: view?.status === "in_progress" ? view : null };
    },
    async listChickenRoadHistory(query = {}) {
      await sleep(delayMs);
      const limit = query.limit ?? CHICKEN_ROAD_HISTORY_DEFAULT_LIMIT;
      if (!Number.isInteger(limit) || limit < 1 || limit > CHICKEN_ROAD_HISTORY_MAX_LIMIT) {
        throw new ApiError("invalid_request", "Invalid history limit", 400);
      }
      const games = [...chickenGames]
        .reverse()
        .filter((g) => g.payout !== null)
        .slice(0, limit)
        .map(chickenView)
        .flatMap((game) => (game.status === "in_progress" ? [] : [game]));
      return { games };
    },
    async startBlackjackHand(body, idempotencyKey) {
      await sleep(delayMs);
      const parsed = blackjackStartRequestSchema.safeParse(body);
      if (!parsed.success) {
        throw new ApiError("invalid_request", "Stake must be between 10 and 500 credits", 400);
      }
      const stake = parseAmount(parsed.data.stake);

      // A retry returns the hand as it is now, in either state, like the backend.
      const previous = blackjackHands.find((h) => h.key === idempotencyKey);
      if (previous) {
        if (previous.stake !== stake) {
          throw conflict("Idempotency-Key was already used for a different stake");
        }
        return blackjackResponse(previous);
      }
      if (blackjackHands.some((h) => h.payout === null)) {
        throw conflict("A Blackjack hand is already in progress");
      }
      if (stake > balance) throw new ApiError("insufficient_funds", "Insufficient funds", 422);

      const shoe = await takeShoe();
      const hand: MockBlackjackHand = {
        handId: newUuid(),
        key: idempotencyKey,
        stake,
        fairness: {
          seedPairId: seedPair.id,
          serverSeedHash: await hashServerSeed(seedPair.serverSeed),
          clientSeed: seedPair.clientSeed,
          nonce: shoe.nonce,
          shoeId: shoe.id,
          cardOffset: shoe.next,
        },
        shoe: fixedShoes.shift() ?? shoe.cards.slice(shoe.next),
        actions: [],
        payout: null,
      };
      blackjackHands.push(hand);
      balance -= stake;
      record("bet", -stake, hand.handId);
      settleBlackjackIfOver(hand);
      return blackjackResponse(hand);
    },
    async playBlackjackAction(body) {
      await sleep(delayMs);
      const parsed = blackjackActionRequestSchema.safeParse(body);
      if (!parsed.success) throw new ApiError("invalid_request", "Invalid action", 400);
      const { handId, action, index } = parsed.data;
      const hand = findBlackjackHand(handId);

      // An index already played replays the hand, if it names the same action.
      const played = hand.actions[index];
      if (played) {
        if (played !== action) throw conflict(`Action ${index} was already played as "${played}"`);
        return blackjackResponse(hand);
      }
      if (hand.payout !== null) throw conflict("This Blackjack hand already finished");
      if (index !== hand.actions.length) {
        throw conflict(`The next action is number ${hand.actions.length}`);
      }
      if (!legalActions(playHand(hand.shoe, hand.actions)).includes(action)) {
        throw conflict(`"${action}" is not allowed in this hand now`);
      }
      // A split and each double put the initial stake on the table again.
      if (action === "split" || action === "double") {
        if (hand.stake > balance)
          throw new ApiError("insufficient_funds", "Insufficient funds", 422);
        balance -= hand.stake;
        record("bet", -hand.stake, hand.handId);
      }
      hand.actions.push(action);
      settleBlackjackIfOver(hand);
      return blackjackResponse(hand);
    },
    async getCurrentBlackjackHand() {
      await sleep(delayMs);
      const hand = blackjackHands.find((h) => h.payout === null);
      const view = hand ? blackjackView(hand) : null;
      const active = blackjackShoe && !blackjackShoe.finished ? blackjackShoe : null;
      const shoe: BlackjackShoe | null = hand
        ? shoeOfHand(hand)
        : active && {
            shoeId: active.id,
            size: SHOE_SIZE,
            cutCard: BLACKJACK_CUT_CARD,
            cardsDealt: active.next,
            reshuffle: false,
          };
      return { hand: view?.status === "player_turn" ? view : null, shoe };
    },
    async listBlackjackHistory(query = {}) {
      await sleep(delayMs);
      const limit = query.limit ?? BLACKJACK_HISTORY_DEFAULT_LIMIT;
      if (!Number.isInteger(limit) || limit < 1 || limit > BLACKJACK_HISTORY_MAX_LIMIT) {
        throw new ApiError("invalid_request", "Invalid history limit", 400);
      }
      const hands = [...blackjackHands]
        .reverse()
        .filter((h) => h.payout !== null)
        .slice(0, limit)
        .map(blackjackView)
        .flatMap((hand) => (hand.status === "settled" ? [hand] : []));
      return { hands };
    },
    async getCurrentCrash(game: CrashGame): Promise<CrashCurrentResponse> {
      ensureCrash(game);
      const state = crashState(game);
      await state.ready;
      await sleep(delayMs);
      return {
        round: state.round ? crashViewOf(state.round) : null,
        myBet: state.myBet ? crashBetView(state.myBet) : null,
        now: new Date().toISOString(),
        limits: { minStake: toAmount(CRASH_MIN_STAKE), maxStake: toAmount(CRASH_MAX_STAKE) },
      };
    },
    async placeCrashBet(
      game: CrashGame,
      body: CrashBetRequest,
      idempotencyKey: string,
    ): Promise<CrashBetResponse> {
      ensureCrash(game);
      const state = crashState(game);
      await state.ready;
      await sleep(delayMs);
      const previous = state.betKeys.get(idempotencyKey);
      if (previous) {
        if (previous.roundId !== body.roundId || previous.stake !== body.stake) {
          throw conflict("Idempotency-Key was already used for a different bet");
        }
        return { ...previous, balance: toAmount(balance) };
      }
      const stake = stakeAmount(body.stake);
      if (stake === null || stake < CRASH_MIN_STAKE || stake > CRASH_MAX_STAKE) {
        throw new ApiError("invalid_request", "Invalid crash bet", 400);
      }
      const round = state.round;
      if (
        !round ||
        round.id !== body.roundId ||
        round.status !== "open" ||
        Date.now() >= round.closesAt
      ) {
        throw new ApiError("invalid_request", "The round is not open for bets", 400);
      }
      if (state.myBet) throw conflict("You already placed a bet in this round");
      if (stake > balance) throw new ApiError("insufficient_funds", "Insufficient funds", 422);

      const betId = newUuid();
      balance -= stake;
      record("bet", -stake, betId);
      state.myBet = { betId, stake, status: "pending", cashoutHundredths: null, payout: null };
      const response: CrashBetResponse = {
        betId,
        roundId: round.id,
        stake: toAmount(stake),
        balance: toAmount(balance),
      };
      state.betKeys.set(idempotencyKey, response);
      return response;
    },
    async cashOutCrash(game: CrashGame, betId: string): Promise<CrashCashoutResponse> {
      ensureCrash(game);
      const state = crashState(game);
      await state.ready;
      await sleep(delayMs);
      const bet = state.myBet;
      if (!bet || bet.betId !== betId) throw new ApiError("not_found", "Bet not found", 404);
      if (bet.status === "settled") {
        if (bet.cashoutHundredths !== null && bet.payout !== null && bet.payout > 0n) {
          return {
            betId,
            cashoutHundredths: bet.cashoutHundredths,
            payout: toAmount(bet.payout),
            balance: toAmount(balance),
          };
        }
        throw new ApiError("invalid_request", "The round already crashed", 400);
      }
      const round = state.round;
      if (!round?.result || round.status === "open") {
        throw new ApiError("invalid_request", "The round has not taken off yet", 400);
      }
      const elapsedMs = Date.now() - round.closesAt;
      if (!canCashOut(elapsedMs, round.result.crashHundredths)) {
        throw new ApiError("invalid_request", "The round already crashed", 400);
      }
      const cashoutHundredths = multiplierAtHundredths(elapsedMs);
      const payout = crashPayout(bet.stake, cashoutHundredths);
      bet.status = "settled";
      bet.cashoutHundredths = cashoutHundredths;
      bet.payout = payout;
      balance += payout;
      record("payout", payout, betId);
      return { betId, cashoutHundredths, payout: toAmount(payout), balance: toAmount(balance) };
    },
    watchCrash(game: CrashGame, onEvent, onStatus) {
      const state = crashState(game);
      state.listeners.add(onEvent);
      ensureCrash(game);
      onStatus?.("connected");
      return () => {
        state.listeners.delete(onEvent);
      };
    },
    async listCrashHistory(game: CrashGame, query = {}): Promise<CrashHistoryResponse> {
      await sleep(delayMs);
      const limit = query.limit ?? CRASH_HISTORY_DEFAULT_LIMIT;
      if (!Number.isInteger(limit) || limit < 1 || limit > CRASH_HISTORY_MAX_LIMIT) {
        throw new ApiError("invalid_request", "Invalid history limit", 400);
      }
      const rounds = [...crashState(game).history].reverse().slice(0, limit).map(crashViewOf);
      return { rounds };
    },
  };
}
