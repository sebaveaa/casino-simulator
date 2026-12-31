import { MAX_MULTIPLIER_HUNDREDTHS, MIN_MULTIPLIER_HUNDREDTHS } from "@casino/shared";

/**
 * How far along its flight a round is drawn: 0 at 1.00x, 1 at the 20.00x cap. It only places the
 * scenery for a multiplier the page already shows; it never predicts where the round ends.
 */
export function flightProgress(hundredths: number): number {
  const clamped = Math.min(
    MAX_MULTIPLIER_HUNDREDTHS,
    Math.max(MIN_MULTIPLIER_HUNDREDTHS, Number.isFinite(hundredths) ? hundredths : 0),
  );
  // Track the plane after the first climb, leaving a little room for long rounds.
  const distance = Math.log(clamped / MIN_MULTIPLIER_HUNDREDTHS);
  const cap = Math.log(MAX_MULTIPLIER_HUNDREDTHS / MIN_MULTIPLIER_HUNDREDTHS);
  const t = clamp(distance / 0.83);
  return 0.94 * (t + t * t * (1 - t)) + 0.06 * (distance / cap);
}

/** Taxi, rotate and climb on the same public timeline, including when joining in flight. */
export function climbAt(travel: number) {
  return smooth((travel - 0.16) / 0.8);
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
