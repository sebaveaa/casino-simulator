import { type CrashGameConfig, CrashPage } from "./crash/CrashPage";
import { DinoStage } from "./crash/DinoStage";

// "dino-crash" is only the internal id; the interface always calls the game "Guacharasaurio".
const dinoConfig: CrashGameConfig = {
  game: "dino-crash",
  title: "Guacharasaurio",
  stageLabel: "Pista",
  Stage: DinoStage,
  impactText: (multiplier) => `¡Impacto! ${multiplier}`,
  capText: "¡Se salvó! 20,00x",
};

/** Guacharasaurio: the Crash engine with the running-Guacharasaurio scene. */
export function DinoCrashPage() {
  return <CrashPage config={dinoConfig} />;
}
