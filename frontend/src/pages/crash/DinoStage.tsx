import { Panorama } from "./Panorama";
import type { CrashStageProps } from "./stageTypes";

export function DinoStage(props: CrashStageProps) {
  return <Panorama {...props} world="dino" />;
}
