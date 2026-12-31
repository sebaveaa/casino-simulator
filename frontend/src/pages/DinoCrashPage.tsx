import { type CrashGameConfig, CrashPage } from "./crash/CrashPage";
import { DinoStage } from "./crash/DinoStage";
import { GuacharasaurioFigure } from "./crash/GuacharasaurioFigure";

// "dino-crash" is only the internal id; the interface always calls the game "Guacharasaurio".
const dinoConfig: CrashGameConfig = {
  game: "dino-crash",
  title: "Guacharasaurio",

  art: (
    <svg
      className="mini-head-art"
      viewBox="76 0 256 209"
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
