import {
  BLACKJACK_RANKS,
  BLACKJACK_SUITS,
  type BlackjackAction,
  type BlackjackCard,
  type BlackjackSettledHand,
  type ChickenRoadFinishedGame,
  type CrashGame,
  type CrashRound,
  handValue,
  parseAmount,
  type RaceRound,
  type RouletteBetResponse,
} from "@casino/shared";
import { encodeActions, encodeCards, encodeRouletteBets, verifyHref } from "./params";

/**
 * The "Verificar" link of each game's fairness block (#15): `/verify` with the bet or round in the
 * URL. A game drawn from the seed pair carries `pair`, so the verifier fills the server seed in
 * once this browser has seen the pair revealed; a shared round carries its revealed seed.
 */
function pairFields(fairness: {
  seedPairId: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
}) {
  return {
    pair: fairness.seedPairId,
    serverSeedHash: fairness.serverSeedHash,
    clientSeed: fairness.clientSeed,
    nonce: String(fairness.nonce),
  };
}

export function rouletteVerifyHref(spin: RouletteBetResponse): string {
  return verifyHref({
    game: "roulette",
    ...pairFields(spin.fairness),
    number: String(spin.result.number),
    bets: encodeRouletteBets(
      spin.bets.map((bet) => ({
        selection: bet.selection,
        stake: parseAmount(bet.stake),
        payout: parseAmount(bet.payout),
      })),
    ),
  });
}

export function chickenRoadVerifyHref(game: ChickenRoadFinishedGame): string {
  return verifyHref({
    game: "chicken-road",
    ...pairFields(game.fairness),
    status: game.status,
    lanes: String(game.lanesCrossed),
    stake: game.stake,
    payout: game.payout,
  });
}

/** The card number (0 to 51) the API showed as rank and suit (see `describeCard`). */
function cardNumber(card: BlackjackCard): number {
  return BLACKJACK_SUITS.indexOf(card.suit) * 13 + BLACKJACK_RANKS.indexOf(card.rank);
}

/**
 * The player's decisions, rebuilt from the settled hand: the API keeps the cards, not the actions,
 * and every decision shows in them. A split made two hands; each card past the second is a hit, or
 * the double when the hand doubled; a hand still under 21 was stood on. Split aces and naturals
 * take no decision, and a dealer natural ends the round before any.
 */
export function blackjackActionsOf(hand: BlackjackSettledHand): BlackjackAction[] {
  const hands = hand.playerHands.map((h) => ({ ...h, cards: h.cards.map(cardNumber) }));
  if (hands.some((h) => h.outcome === "dealer_blackjack")) return [];
  const split = hands.length > 1;
  if (split && hands[0]?.cards[0] !== undefined && hands[0].cards[0] % 13 === 0) return ["split"];
  const actions: BlackjackAction[] = split ? ["split"] : [];
  for (const { cards, doubled } of hands) {
    if (doubled) {
      actions.push("double");
      continue;
    }
    for (let i = 2; i < cards.length; i++) actions.push("hit");
    if (handValue(cards).total < 21) actions.push("stand");
  }
  return actions;
}

export function blackjackVerifyHref(hand: BlackjackSettledHand): string {
  const { fairness } = hand;
  return verifyHref({
    game: "blackjack",
    ...pairFields(fairness),
    cardOffset: String(fairness.cardOffset),
    actions: encodeActions(blackjackActionsOf(hand)),
    shoe: fairness.shoeId ?? "",
    player: encodeCards(hand.playerHands.map((h) => h.cards.map(cardNumber))),
    dealer: encodeCards([hand.dealerCards.map(cardNumber)]),
  });
}

/** `null` until the race has run: before that the seed and the result are secret. */
export function raceVerifyHref(round: RaceRound): string | null {
  if (!round.serverSeed || !round.result) return null;
  return verifyHref({
    game: "races",
    round: round.id,
    serverSeed: round.serverSeed,
    serverSeedHash: round.serverSeedHash,
    order: round.result.order.join(","),
  });
}

/** `null` until the impact: before that the seed and the result are secret. */
export function crashVerifyHref(game: CrashGame, round: CrashRound): string | null {
  if (!round.serverSeed || !round.result) return null;
  return verifyHref({
    game,
    round: round.id,
    serverSeed: round.serverSeed,
    serverSeedHash: round.serverSeedHash,
    crash: String(round.result.crashHundredths),
  });
}
