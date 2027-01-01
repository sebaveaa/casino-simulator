import { CHICKEN_ROAD_MULTIPLIERS } from "@casino/shared";
import { useLayoutEffect, useRef, useState } from "react";
import { formatMultiplier } from "../chicken-road/format";
import { Road as Fallback } from "../chicken-road/Road";
import { type ChickenRoadView, REVEAL_MS } from "../chicken-road/useChickenRoad";
import { sceneIndex } from "./pace";
import { animate, panorama } from "./panorama";
import { SceneWipe, useAutoScene, useReducedMotion } from "./Scenery";
import { laneX, street } from "./street";

const SCENES = ["Caracas en miniatura", "Sushi de medianoche"] as const;

type Props = {
  view: ChickenRoadView;
  nextNonce?: number | null;
  onStep?: () => void;
  disabled?: boolean;
};

export function Road(props: Props) {
  const { view, nextNonce = null, onStep, disabled } = props;
  const game = view.kind === "bet" ? null : view.game;
  const hit = game?.status === "lost" ? game.hitLane : 0;
  const step = hit || game?.lanesCrossed || 0;
  const id = game?.gameId ?? "";
  const status = game?.status;
  const reduced = useReducedMotion();
  const sceneKey = id || (nextNonce !== null ? `next:${nextNonce}` : null);
  const targetScene = game
    ? game.fairness.nonce % SCENES.length
    : nextNonce !== null
      ? nextNonce % SCENES.length
      : 0;
  const { scene, wipe } = useAutoScene(sceneKey, targetScene, reduced);
  const canvas = useRef<HTMLCanvasElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const last = useRef({ id: "", step: 0, entries: [] as number[] });
  const [fallback, fail] = useState(
    () => typeof Path2D === "undefined" || typeof ResizeObserver === "undefined",
  );

  useLayoutEffect(() => {
    if (!canvas.current || fallback) return;
    let screen: ReturnType<typeof panorama>;
    try {
      screen = panorama(canvas.current, 608);
    } catch {
      fail(true);
      return;
    }
    const now = performance.now() / 1000;
    const previous = last.current;
    const same = previous.id === id;
    const entries = same ? previous.entries : [];
    // Restoring a game should never play the previous crossing again.
    if (!same || step !== previous.step || reduced) {
      entries[step] = same && step === previous.step + 1 && !reduced ? now : now - 4;
    }
    last.current = { id, step, entries };
    const take = sceneIndex(id);
    const cashAt = status === "cashed_out" && !reduced ? now : null;
    const run = () => {
      const world = reduced ? now : performance.now() / 1000;
      const age = world - (entries[step] ?? now);
      const reveal = REVEAL_MS / 1000;
      const elapsed = age < reveal ? (age * 0.65) / reveal : 0.65 + age - reveal;
      screen.paint((narrow) => {
        const camera = street(scene + 1, narrow, {
          step,
          hit,
          cash: status === "cashed_out",
          completed: status === "completed",
          elapsed: cashAt === null ? elapsed : 0.9 + world - cashAt,
          world,
          entries,
          take,
        });
        if (button.current) {
          const width = narrow ? 608 : 1200;
          button.current.style.left = `${((laneX(step + 1) - camera - 73.5) * 100) / width}%`;
          button.current.style.width = `${(147 * 100) / width}%`;
        }
      });
    };
    run();
    const stop = reduced ? null : animate(run);
    return () => {
      stop?.();
      screen.destroy();
    };
  }, [scene, reduced, id, step, hit, status, fallback]);
  if (fallback) return <Fallback {...props} />;
  return (
    <>
      <div className="arcade-film" data-scene={SCENES[scene]}>
        <canvas ref={canvas} />
        <SceneWipe wipe={wipe} names={SCENES} />
        <span className="arcade-sr">
          Carriles y multiplicadores.{" "}
          {CHICKEN_ROAD_MULTIPLIERS.map((m, i) => `${i + 1} · ${formatMultiplier(m)}`).join(", ")}.
        </span>
        {view.kind === "playing" && onStep && (
          <button
            ref={button}
            type="button"
            className="arcade-lane"
            aria-label={`Cruzar al carril ${step + 1}`}
            disabled={disabled}
            onClick={onStep}
          />
        )}
      </div>
      <p className="arcade-note">El tráfico es decorativo. Esperar no cambia el resultado.</p>
    </>
  );
}
