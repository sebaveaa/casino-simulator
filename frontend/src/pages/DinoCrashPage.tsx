import { type CrashGameConfig, CrashPage } from "./crash/CrashPage";
import { DinoStage } from "./crash/DinoStage";
import { GuacharasaurioFigure } from "./crash/GuacharasaurioFigure";

// "dino-crash" is only the internal id; the interface always calls the game "Guacharasaurio".
const dinoConfig: CrashGameConfig = {
  game: "dino-crash",
  title: "Guacharasaurio",
  // The figure's head and body, cropped from its 200×120 box for the round badge.
  art: (
    <svg
      className="mini-head-art"
      viewBox="22 0 150 104"
      aria-hidden="true"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <GuacharasaurioFigure />
    </svg>
  ),
  stageLabel: "Pista",
  Stage: DinoStage,
  impactText: (multiplier) => `¡Impacto! ${multiplier}`,
  capText: "¡Se salvó! 20,00x",
};

/** Guacharasaurio: the Crash engine with the running-Guacharasaurio scene. */
export function DinoCrashPage() {
  return <CrashPage config={dinoConfig} />;
}
