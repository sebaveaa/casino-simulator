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

// Visual effects only. The server has already resolved the round before either ending runs.
export type Landing = "water" | "parachute";
export function landingFor(roundId: string | null): Landing {
  return roundId && /[13579bdf]$/i.test(roundId) ? "parachute" : "water";
}

// Impact starts at head contact. The meteor still has to travel down to the road.
export const groundContact = 0.23;

export function clamp(value: number) {
  return Math.max(0, Math.min(1, value));
}
export function smooth(value: number) {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
}
export function out(value: number) {
  return 1 - (1 - clamp(value)) ** 3;
}
