/** What a Crash scene (Guacharasaurio, Despegue) needs to draw itself. */
export interface CrashStageProps {
  /** `waiting` before takeoff, `flying` in the air, then the outcome. */
  phase: "waiting" | "flying" | "impact" | "cap";
  /** The current multiplier in hundredths, for height/progress of the animation. */
  hundredths: number;
  /** Stable visual choice for every viewer, independent of the multiplier. */
  roundId: string | null;
}
