import { z } from "zod";
import type { Money } from "../money";
import type { Rng } from "../rng";
import { CRASH_GAMES } from "./crash";

/**
 * Canonical identifiers of every active game in the codebase.
 *
 * Slots was replaced by the mini games (`chicken-road`, `dino-crash`, `aviator`; README §1), so
 * `"slots"` is excluded here and remains only in the database `BetGame` check constraint for
 * migration compatibility.
 */
export const gameIds = ["roulette", "races", "blackjack", "chicken-road", ...CRASH_GAMES] as const;
export const gameIdSchema = z.enum(gameIds);
export type GameId = z.infer<typeof gameIdSchema>;

/** Every bet carries a stake in minor units. */
export type Wager = { stake: Money };

/**
 * Rules of one game (README §4.1). Implemented by the single-outcome / step-based games
 * (`roulette`, `races`, `blackjack`, `chicken-road`). Implementations are pure so the browser
 * verifier runs the exact server code (§5.3).
 *
 * Crash games (`dino-crash`, `aviator`) share a round-and-curve engine in `./crash.ts`
 * (`resolveCrash`, `multiplierAtHundredths`, `canCashOut`) instead of this interface.
 */
export interface Game<Bet extends Wager, Result> {
  readonly id: GameId;
  /** Checks the selection is legal and the stake is greater than zero. */
  validateBet(bet: Bet): boolean;
  /** Pure: the same bet and the same `rng` sequence give the same result. */
  resolve(bet: Bet, rng: Rng): Result;
  /**
   * Total returned to the player, stake included; `0n` when the bet loses.
   * Example (README §3.1): a 100 stake that wins 2x pays 200.
   */
  payout(bet: Bet, result: Result): Money;
}
