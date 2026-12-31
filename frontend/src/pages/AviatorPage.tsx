import { type CrashGameConfig, CrashPage } from "./crash/CrashPage";
import { PlaneFigure } from "./crash/PlaneFigure";
import { PlaneStage } from "./crash/PlaneStage";

// "aviator" is only the internal identifier; the interface always calls the game "Despegue".
const aviatorConfig: CrashGameConfig = {
  game: "aviator",
  title: "Despegue",
  // The stage's plane, climbing, for the round badge.
  art: (
    <svg
      className="mini-head-art"
      viewBox="-20 -18 370 276"
      aria-hidden="true"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <g transform="rotate(-18 160 110)">
        <PlaneFigure />
      </g>
    </svg>
  ),
  stageLabel: "Cielo",
  Stage: PlaneStage,
  impactText: (multiplier) => `Fin del vuelo · ${multiplier}`,
  capText: "¡Llegó al cielo! 20,00x",
};

/** Despegue: the Crash engine with the climbing-plane scene. */
export function AviatorPage() {
  return <CrashPage config={aviatorConfig} />;
}
