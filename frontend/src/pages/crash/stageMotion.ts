import { MAX_MULTIPLIER_HUNDREDTHS, MIN_MULTIPLIER_HUNDREDTHS } from "@casino/shared";

/** Bends the log of the multiplier so the scene moves fast early, where most rounds end. */
function bend(hundredths: number): number {
  return 1 - 1 / (1 + Math.log(hundredths / MIN_MULTIPLIER_HUNDREDTHS) * 1.6);
}

const BEND_AT_CAP = bend(MAX_MULTIPLIER_HUNDREDTHS);

/**
 * How far along its flight a round is drawn: 0 at 1.00x, 1 at the 20.00x cap. It only places the
 * scenery for a multiplier the page already shows; it never predicts where the round ends.
 */
export function flightProgress(hundredths: number): number {
  const clamped = Math.min(
    MAX_MULTIPLIER_HUNDREDTHS,
    Math.max(MIN_MULTIPLIER_HUNDREDTHS, Number.isFinite(hundredths) ? hundredths : 0),
  );
  return bend(clamped) / BEND_AT_CAP;
}

/** How fast the scenery runs: 1 below 2.00x, 2 below 5.00x, 3 from 5.00x on. */
export function paceOf(hundredths: number): 1 | 2 | 3 {
  if (hundredths >= 500) return 3;
  if (hundredths >= 200) return 2;
  return 1;
}
