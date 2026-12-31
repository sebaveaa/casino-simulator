import { Panorama } from "./Panorama";
import type { CrashStageProps } from "./stageTypes";

export function PlaneStage(props: CrashStageProps) {
  return <Panorama {...props} world="plane" />;
}
