import type { CrashGame } from "@casino/shared";

/** The words that tell the two Crash games apart: the plane takes off, the Guacharasaurio runs. */
export interface CrashCopy {
  /** Before the countdown: "despega en 8 s". */
  startsIn: string;
  /** Main button with a bet placed, before the start. */
  waitingForStart: string;
  /** Panel note for a player without a bet once the round runs. */
  alreadyStarted: string;
  /** Panel note when bets have closed and the round is about to start. */
  startingSoon: string;
  /** Phase pill while the round runs. */
  running: string;
  /** "¿Cómo se juega?" steps. */
  howToSteps: readonly string[];
  /** When the server seed hash is published, for "Ronda verificable". */
  beforeStart: string;
}

const LOSE_STEP = "Si llega el impacto antes de que retires, pierdes la apuesta.";

export const CRASH_COPY: Record<CrashGame, CrashCopy> = {
  "dino-crash": {
    startsIn: "arranca en",
    waitingForStart: "Esperando el arranque",
    alreadyStarted: "Esta ronda ya arrancó. Espera la próxima para apostar.",
    startingSoon: "Apuestas cerradas: arranca en un instante.",
    running: "¡En carrera!",
    howToSteps: [
      "Elige el monto y pulsa Apostar antes del arranque.",
      "Cuando arranque, pulsa Retirar (o Enter / Espacio) para cobrar tu apuesta por el multiplicador.",
      LOSE_STEP,
    ],
    beforeStart: "antes del arranque",
  },
  aviator: {
    startsIn: "despega en",
    waitingForStart: "Esperando el despegue",
    alreadyStarted: "Esta ronda ya despegó. Espera la próxima para apostar.",
    startingSoon: "Apuestas cerradas: despega en un instante.",
    running: "¡En vuelo!",
    howToSteps: [
      "Elige el monto y pulsa Apostar antes del despegue.",
      "Cuando despegue, pulsa Retirar (o Enter / Espacio) para cobrar tu apuesta por el multiplicador.",
      LOSE_STEP,
    ],
    beforeStart: "antes del despegue",
  },
};
