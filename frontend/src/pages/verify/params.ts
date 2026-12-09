import {
  ANIMAL_COUNT,
  BLACKJACK_CUT_CARD,
  type BlackjackAction,
  type ChickenRoadFinishedGame,
  crashResultSchema,
  LANE_COUNT,
  MAX_MULTIPLIER_HUNDREDTHS,
  type Money,
  type RouletteSelection,
  raceResultSchema,
  rouletteSelectionSchema,
  selectionKey,
} from "@casino/shared";
import type {
  verifyBlackjack,
  verifyChickenRoad,
  verifyCrash,
  verifyRace,
  verifyRoulette,
} from "./verification";

/**
 * The verifier's form lives in the URL (#15): every field is a query parameter with the same name,
 * so a "Verificar" link from a game opens `/verify` already filled in, and the page can be shared.
 */
export const VERIFY_GAMES = [
  "roulette",
  "chicken-road",
  "blackjack",
  "races",
  "dino-crash",
  "aviator",
] as const;
export type VerifyGame = (typeof VERIFY_GAMES)[number];

export const GAME_LABELS: Record<VerifyGame, string> = {
  roulette: "Ruleta",
  "chicken-road": "Cruza la Calle",
  blackjack: "Blackjack",
  races: "Carreras de animalitos",
  "dino-crash": "Guacharasaurio",
  aviator: "Despegue",
};

/** Games drawn from the player's seed pair (README §5.1); the rest have a seed per round (§5.2). */
export function isPairGame(game: VerifyGame): game is "roulette" | "chicken-road" | "blackjack" {
  return game === "roulette" || game === "chicken-road" || game === "blackjack";
}

/**
 * `pair` is the seed pair id, to fill the server seed in from the pairs this browser saw revealed.
 * `bets`, `stake`, `payout`, `player`, `dealer`, `shoe`, `order` and `crash` are the recorded bet
 * or round, which only links write; the others are fields the player can type.
 */
const FIELD_NAMES = [
  "game",
  "pair",
  "serverSeed",
  "serverSeedHash",
  "clientSeed",
  "nonce",
  "number",
  "bets",
  "status",
  "lanes",
  "stake",
  "payout",
  "cardOffset",
  "actions",
  "shoe",
  "player",
  "dealer",
  "round",
  "order",
  "crash",
] as const;
type FieldName = (typeof FIELD_NAMES)[number];
export type VerifyFields = Record<FieldName, string>;

export const emptyFields: VerifyFields = Object.fromEntries(
  FIELD_NAMES.map((name) => [name, name === "game" ? "roulette" : ""]),
) as VerifyFields;

function isVerifyGame(value: string): value is VerifyGame {
  return (VERIFY_GAMES as readonly string[]).includes(value);
}

export function fieldsFromParams(params: URLSearchParams): VerifyFields {
  const fields = { ...emptyFields };
  for (const name of FIELD_NAMES) fields[name] = params.get(name) ?? fields[name];
  if (!isVerifyGame(fields.game)) fields.game = "roulette";
  return fields;
}

/** The `/verify` link for these fields; empty ones are left out. */
export function verifyHref(fields: Partial<VerifyFields>): string {
  const params = new URLSearchParams();
  for (const name of FIELD_NAMES) {
    const value = fields[name];
    if (value) params.set(name, value);
  }
  return `/verify?${params.toString()}`;
}

const ACTION_WORDS: Record<BlackjackAction, string> = {
  hit: "pedir",
  stand: "plantarse",
  double: "doblar",
  split: "separar",
};

/** Actions as the player reads them: "separar, pedir, plantarse". */
export function encodeActions(actions: readonly BlackjackAction[]): string {
  return actions.map((action) => ACTION_WORDS[action]).join(", ");
}

function parseActions(text: string): BlackjackAction[] | null {
  const words = text.split(",").map((word) => word.trim().toLowerCase());
  if (words.length === 1 && words[0] === "") return [];
  const actions: BlackjackAction[] = [];
  for (const word of words) {
    const action = (Object.keys(ACTION_WORDS) as BlackjackAction[]).find(
      (a) => a === word || ACTION_WORDS[a] === word,
    );
    if (!action) return null;
    actions.push(action);
  }
  return actions;
}

/** Card numbers (0 to 51), comma-separated, with `|` between hands: "28,13|35,14,1". */
export function encodeCards(hands: readonly (readonly number[])[]): string {
  return hands.map((cards) => cards.join(",")).join("|");
}

function parseCards(text: string): number[][] | null {
  const hands = text.split("|").map((hand) => hand.split(",").map((card) => Number(card)));
  const valid = hands.every((cards) =>
    cards.every((card) => Number.isInteger(card) && card >= 0 && card <= 51),
  );
  return valid ? hands : null;
}

type SpinBet = { selection: RouletteSelection; stake: Money; payout: Money };

/** One `selection@stake=payout` per bet, amounts in minor units: "straight:8@100=3600". */
export function encodeRouletteBets(bets: readonly SpinBet[]): string {
  return bets.map((bet) => `${selectionKey(bet.selection)}@${bet.stake}=${bet.payout}`).join(",");
}

function parseSelection(key: string): RouletteSelection | null {
  const [type, value = ""] = key.split(":");
  const raw =
    type === "straight" || type === "dozen"
      ? { type, [type === "straight" ? "number" : "dozen"]: Number(value) }
      : { type, [type === "color" ? "color" : "parity"]: value };
  const parsed = rouletteSelectionSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

const AMOUNT = /^\d{1,19}$/;

function parseRouletteBets(text: string): SpinBet[] | null {
  const bets: SpinBet[] = [];
  for (const item of text.split(",")) {
    const match = /^([a-z]+:[a-z0-9]+)@(\d+)=(\d+)$/.exec(item);
    const selection = match && parseSelection(match[1] as string);
    if (!match || !selection || !AMOUNT.test(match[2] as string)) return null;
    bets.push({ selection, stake: BigInt(match[2] as string), payout: BigInt(match[3] as string) });
  }
  return bets;
}

const HASH = /^[0-9a-f]{64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A whole number from `min` to `max` written in plain digits, or null. */
function wholeNumber(text: string, min: number, max: number): number | null {
  if (!/^\d{1,15}$/.test(text)) return null;
  const value = Number(text);
  return value >= min && value <= max ? value : null;
}

export type ParsedVerification =
  | { game: "roulette"; input: Parameters<typeof verifyRoulette>[0] }
  | { game: "chicken-road"; input: Parameters<typeof verifyChickenRoad>[0] }
  | { game: "blackjack"; input: Parameters<typeof verifyBlackjack>[0] }
  | { game: "races"; input: Parameters<typeof verifyRace>[0] }
  | { game: "dino-crash" | "aviator"; input: Parameters<typeof verifyCrash>[0] };

const BAD_LINK = "Los datos registrados del enlace no son válidos.";

/** Reads the form into the input of one verification, or lists what is wrong in Spanish. */
export function parseFields(
  raw: VerifyFields,
): { ok: true; value: ParsedVerification } | { ok: false; errors: string[] } {
  const f = Object.fromEntries(
    Object.entries(raw).map(([name, value]) => [name, value.trim()]),
  ) as VerifyFields;
  const game = isVerifyGame(f.game) ? f.game : "roulette";
  const errors: string[] = [];
  let badLink = false;
  /** A recorded field from a link: absent is fine, malformed is an error. */
  const recorded = <T>(text: string, parse: (text: string) => T | null): T | undefined => {
    if (text === "") return undefined;
    const value = parse(text);
    if (value === null) badLink = true;
    return value ?? undefined;
  };

  if (f.serverSeed === "") errors.push("Pegue la semilla del servidor revelada.");
  const serverSeedHash = f.serverSeedHash.toLowerCase();
  if (!HASH.test(serverSeedHash)) {
    errors.push("El hash publicado debe tener 64 caracteres hexadecimales.");
  }
  const seed = { serverSeed: f.serverSeed, serverSeedHash };

  if (!isPairGame(game)) {
    if (!UUID.test(f.round)) errors.push("El id de la ronda no es válido.");
    const round = { roundId: f.round.toLowerCase(), ...seed };
    let value: ParsedVerification;
    if (game === "races") {
      const order = recorded(f.order, (text) => {
        const animals = text.split(",").map(Number);
        const parsed = raceResultSchema.safeParse({ winner: animals[0], order: animals });
        return parsed.success && new Set(animals).size === ANIMAL_COUNT ? parsed.data : null;
      });
      value = { game, input: { ...round, recorded: order } };
    } else {
      const crash = recorded(f.crash, (text) => {
        const hundredths = wholeNumber(text, 0, MAX_MULTIPLIER_HUNDREDTHS);
        const parsed = crashResultSchema.safeParse({
          crashHundredths: hundredths,
          outcome: hundredths === MAX_MULTIPLIER_HUNDREDTHS ? "cap" : "impact",
        });
        return parsed.success ? parsed.data : null;
      });
      value = { game, input: { ...round, recorded: crash } };
    }
    if (badLink) errors.push(BAD_LINK);
    return errors.length > 0 ? { ok: false, errors } : { ok: true, value };
  }

  if (f.clientSeed === "") errors.push("Pegue la semilla del cliente.");
  const nonce = wholeNumber(f.nonce, 0, Number.MAX_SAFE_INTEGER);
  if (nonce === null) errors.push("El nonce debe ser un número entero mayor o igual a 0.");
  const pair = { ...seed, clientSeed: f.clientSeed, nonce: nonce ?? 0 };

  let value: ParsedVerification;
  if (game === "roulette") {
    const number = f.number === "" ? undefined : wholeNumber(f.number, 0, 36);
    if (number === null) errors.push("El número registrado debe estar entre 0 y 36.");
    const bets = recorded(f.bets, parseRouletteBets);
    value = {
      game,
      input: {
        ...pair,
        ...(number != null && { recorded: { number } }),
        ...(bets && { bets }),
      },
    };
  } else if (game === "chicken-road") {
    const status = f.status as ChickenRoadFinishedGame["status"];
    const lanes = wholeNumber(f.lanes, 0, LANE_COUNT);
    const fits =
      lanes !== null &&
      ((status === "lost" && lanes < LANE_COUNT) ||
        (status === "cashed_out" && lanes >= 1 && lanes < LANE_COUNT) ||
        (status === "completed" && lanes === LANE_COUNT));
    if (!fits) errors.push("Los carriles cruzados no corresponden con el estado de la partida.");
    const amount = (text: string) => (AMOUNT.test(text) ? BigInt(text) : null);
    const stake = recorded(f.stake, amount);
    const payout = recorded(f.payout, amount);
    value = {
      game,
      input: {
        ...pair,
        recorded: {
          status,
          lanesCrossed: lanes ?? 0,
          ...(payout !== undefined && { payout }),
        },
        ...(stake !== undefined && { stake }),
      },
    };
  } else {
    const cardOffset = wholeNumber(f.cardOffset, 0, BLACKJACK_CUT_CARD - 1);
    if (cardOffset === null) {
      errors.push(
        `La posición en el zapato debe ser un número entero entre 0 y ${BLACKJACK_CUT_CARD - 1}.`,
      );
    }
    const actions = parseActions(f.actions);
    if (actions === null) {
      errors.push(
        "Las acciones deben ser pedir, plantarse, doblar o separar, separadas por comas.",
      );
    }
    const playerHands = recorded(f.player, parseCards);
    const dealer = recorded(f.dealer, parseCards);
    const cards =
      playerHands && dealer?.length === 1 && dealer[0]
        ? { playerHands, dealerCards: dealer[0] }
        : undefined;
    value = {
      game,
      input: {
        ...pair,
        cardOffset: cardOffset ?? 0,
        actions: actions ?? [],
        ...(cards && { recorded: cards }),
      },
    };
  }
  if (badLink) errors.push(BAD_LINK);
  return errors.length > 0 ? { ok: false, errors } : { ok: true, value };
}
