import type { ParsedVerification } from "./params";
import {
  verifyBlackjack,
  verifyChickenRoad,
  verifyCrash,
  verifyRace,
  verifyRoulette,
} from "./verification";

type Input<G extends ParsedVerification["game"]> = Extract<
  ParsedVerification,
  { game: G }
>["input"];
type Result<F extends (...args: never[]) => unknown> = Awaited<ReturnType<F>>;

/** A finished verification: the game, what was checked, and what the browser recomputed. */
export type VerifyOutcome =
  | { game: "roulette"; input: Input<"roulette">; report: Result<typeof verifyRoulette> }
  | {
      game: "chicken-road";
      input: Input<"chicken-road">;
      report: Result<typeof verifyChickenRoad>;
    }
  | { game: "blackjack"; input: Input<"blackjack">; report: Result<typeof verifyBlackjack> }
  | { game: "races"; input: Input<"races">; report: Result<typeof verifyRace> }
  | {
      game: "dino-crash" | "aviator";
      input: Input<"dino-crash" | "aviator">;
      report: Result<typeof verifyCrash>;
    };

/** Runs one verification in the browser: no API call, only the pure rules from `shared/`. */
export async function runVerification(parsed: ParsedVerification): Promise<VerifyOutcome> {
  switch (parsed.game) {
    case "roulette":
      return { ...parsed, report: await verifyRoulette(parsed.input) };
    case "chicken-road":
      return { ...parsed, report: await verifyChickenRoad(parsed.input) };
    case "blackjack":
      return { ...parsed, report: await verifyBlackjack(parsed.input) };
    case "races":
      return { ...parsed, report: await verifyRace(parsed.input) };
    default:
      return { ...parsed, report: await verifyCrash(parsed.input) };
  }
}
