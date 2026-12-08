import {
  type BlackjackOutcome,
  type CrashResult,
  describeCard,
  formatCredits,
  LANE_COUNT,
  MAX_MULTIPLIER_HUNDREDTHS,
  type Money,
  pocketColor,
  type RaceResult,
} from "@casino/shared";
import type { ReactNode } from "react";
import { OUTCOME_TITLES, SUIT_SYMBOLS } from "../blackjack/format";
import { formatMultiplier } from "../crash/format";
import { animalName } from "../races/animals";
import { COLOR_NAMES, selectionLabel } from "../roulette/selections";
import type { ParsedVerification } from "./params";
import {
  type Report,
  type Verdict,
  verdictOf,
  type verifyBlackjack,
  type verifyChickenRoad,
  type verifyCrash,
  type verifyRace,
  type verifyRoulette,
} from "./verification";

/** A finished verification: what was checked and what the browser recomputed. */
export type VerifyOutcome =
  | {
      game: "roulette";
      input: Extract<ParsedVerification, { game: "roulette" }>["input"];
      report: Awaited<ReturnType<typeof verifyRoulette>>;
    }
  | {
      game: "chicken-road";
      input: Extract<ParsedVerification, { game: "chicken-road" }>["input"];
      report: Awaited<ReturnType<typeof verifyChickenRoad>>;
    }
  | {
      game: "blackjack";
      input: Extract<ParsedVerification, { game: "blackjack" }>["input"];
      report: Awaited<ReturnType<typeof verifyBlackjack>>;
    }
  | {
      game: "races";
      input: Extract<ParsedVerification, { game: "races" }>["input"];
      report: Awaited<ReturnType<typeof verifyRace>>;
    }
  | {
      game: "dino-crash" | "aviator";
      input: Extract<ParsedVerification, { game: "dino-crash" | "aviator" }>["input"];
      report: Awaited<ReturnType<typeof verifyCrash>>;
    };

const VERDICT_TEXT: Record<Verdict, string> = {
  match: "Coincide: el resultado es exactamente el que dictan las semillas.",
  mismatch: "No coincide.",
  unchecked:
    "El hash coincide. No hay un resultado registrado con el cual comparar: revise el resultado recalculado.",
};

const credits = (amount: Money) => `${formatCredits(amount)} créditos`;

function pocketText(number: number): string {
  return number === 0 ? "0 (verde)" : `${number} (${COLOR_NAMES[pocketColor(number)]})`;
}

const STATUS_TEXT = {
  lost: (lanes: number) => `Perdida en el carril ${lanes + 1}`,
  cashed_out: (lanes: number) =>
    `Retirada tras ${lanes} ${lanes === 1 ? "carril" : "carriles"} cruzados`,
  completed: () => `Llegó a la meta (${LANE_COUNT} carriles)`,
} as const;

function cardsText(cards: readonly number[]): string {
  return cards
    .map((card) => {
      const { rank, suit } = describeCard(card);
      return `${rank}${SUIT_SYMBOLS[suit]}`;
    })
    .join(" ");
}

function handsText(hands: readonly { cards: readonly number[]; outcome?: BlackjackOutcome }[]) {
  return hands
    .map((hand, i) => {
      const label = hands.length > 1 ? `Mano ${i + 1}: ` : "";
      const outcome = hand.outcome ? ` (${OUTCOME_TITLES[hand.outcome]})` : "";
      return `${label}${cardsText(hand.cards)}${outcome}`;
    })
    .join(" · ");
}

function orderText(result: RaceResult): string {
  return result.order.map((animal, place) => `${place + 1}.º ${animalName(animal)}`).join(", ");
}

function crashText(result: CrashResult): string {
  return result.crashHundredths === MAX_MULTIPLIER_HUNDREDTHS
    ? `${formatMultiplier(result.crashHundredths)} (llegó al tope)`
    : `Impacto en ${formatMultiplier(result.crashHundredths)}`;
}

/** The recomputed and the recorded result, as label and value pairs. */
function rows(outcome: VerifyOutcome): [string, ReactNode][] {
  switch (outcome.game) {
    case "roulette": {
      const { report, input } = outcome;
      const list: [string, ReactNode][] = [
        ["Número recalculado", pocketText(report.result.number)],
      ];
      if (input.recorded) list.push(["Número registrado", pocketText(input.recorded.number)]);
      for (const [i, bet] of (input.bets ?? []).entries()) {
        const paid = report.payouts[i] ?? 0n;
        const recorded = bet.payout === undefined ? "" : ` (registrado: ${credits(bet.payout)})`;
        list.push([
          `${selectionLabel(bet.selection)}, ${credits(bet.stake)}`,
          `Paga ${credits(paid)}${recorded}`,
        ]);
      }
      return list;
    }
    case "chicken-road": {
      const { report, input } = outcome;
      const road =
        report.road.hitLane === null
          ? `Ningún auto en los ${LANE_COUNT} carriles`
          : `El auto pasa por el carril ${report.road.hitLane}`;
      const list: [string, ReactNode][] = [["Calle recalculada", road]];
      if (report.outcome) {
        list.push([
          "Partida recalculada",
          STATUS_TEXT[report.outcome.status](report.outcome.lanesCrossed),
        ]);
      }
      if (input.recorded) {
        list.push([
          "Partida registrada",
          STATUS_TEXT[input.recorded.status](input.recorded.lanesCrossed),
        ]);
      }
      if (report.payout !== null) list.push(["Pago recalculado", credits(report.payout)]);
      if (input.recorded?.payout !== undefined) {
        list.push(["Pago registrado", credits(input.recorded.payout)]);
      }
      return list;
    }
    case "blackjack": {
      const { report, input } = outcome;
      const list: [string, ReactNode][] = [];
      if (report.result) {
        list.push(["Sus cartas recalculadas", handsText(report.result.playerHands)]);
        list.push(["Cartas de la banca recalculadas", cardsText(report.result.dealerCards)]);
      } else {
        list.push([
          "Acciones",
          "Estas acciones no son posibles con las cartas del zapato: revise la lista.",
        ]);
      }
      if (input.recorded) {
        const hands = input.recorded.playerHands.map((cards) => ({ cards }));
        list.push(["Sus cartas registradas", handsText(hands)]);
        list.push(["Cartas de la banca registradas", cardsText(input.recorded.dealerCards)]);
      }
      return list;
    }
    case "races": {
      const { report, input } = outcome;
      const list: [string, ReactNode][] = [["Orden recalculado", orderText(report.result)]];
      if (input.recorded) list.push(["Orden registrado", orderText(input.recorded)]);
      return list;
    }
    default: {
      const { report, input } = outcome;
      const list: [string, ReactNode][] = [["Resultado recalculado", crashText(report.result)]];
      if (input.recorded) list.push(["Resultado registrado", crashText(input.recorded)]);
      return list;
    }
  }
}

function hashText({ hashMatches }: Report): string {
  return hashMatches
    ? "Coincide: SHA-256 de la semilla revelada es el hash publicado."
    : "No coincide: esta semilla no es la que se publicó.";
}

export function VerifyResult({ outcome }: { outcome: VerifyOutcome }) {
  const verdict = verdictOf(outcome.report);
  const resultMatches = outcome.report.resultMatches;
  return (
    <div className={`verify-result verify-result-${verdict}`}>
      <p className="verify-verdict" data-testid="verify-verdict">
        {VERDICT_TEXT[verdict]}
      </p>
      <dl>
        <div className="verify-row">
          <dt>Hash de la semilla del servidor</dt>
          <dd>{hashText(outcome.report)}</dd>
        </div>
        {resultMatches !== null && (
          <div className="verify-row">
            <dt>Resultado</dt>
            <dd>
              {resultMatches ? "Coincide con el registrado." : "No coincide con el registrado."}
            </dd>
          </div>
        )}
        {rows(outcome).map(([label, value]) => (
          <div key={label} className="verify-row">
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
