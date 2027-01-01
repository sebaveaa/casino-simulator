import { useEffect, useRef, useState } from "react";
import { sceneIndex, sceneVariant } from "../arcade/pace";
import { SceneWipe, useAutoScene, useReducedMotion } from "../arcade/Scenery";
import { animalName } from "./animals";
import { trackProgress } from "./trackMotion";
import { createTrackScene, type TrackScene } from "./trackScene";

const SCENES = ["Gran Premio Salvaje", "Salto Ángel"] as const;

export interface RaceTrackProps {
  /** Arrival order the server already decided (animal ids, `order[0]` wins); null before it is known. */
  order: number[] | null;
  roundId?: string | null;
  settlesAt?: string | undefined;
  settled?: boolean;
  /** Server clock time at which the race started; null while there is no race. */
  startedAtMs: number | null;
  durationMs: number;
  /** Clock used for the animation, injectable for tests. */
  now?: () => number;
  /** Called once per race when the animation ends (or is skipped). */
  onFinish?: () => void;
}

export function RaceTrack({
  order,
  roundId,
  settlesAt,
  settled,
  startedAtMs,
  durationMs,
  now = Date.now,
  onFinish,
}: RaceTrackProps) {
  const reduced = useReducedMotion();
  const targetVariant = roundId ? sceneVariant(roundId, SCENES.length) : 0;
  const { scene: variant, wipe } = useAutoScene(roundId ?? null, targetVariant, reduced);
  const host = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<TrackScene | null>(null);
  const [failed, setFailed] = useState(false);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;
  const nowRef = useRef(now);
  nowRef.current = now;
  const finishedFor = useRef<string | null>(null);

  // Mount once. Cleanup also covers StrictMode's mount, unmount, mount sequence.
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let cancelled = false;
    let created: TrackScene | null = null;
    createTrackScene(element).then(
      (s) => {
        if (cancelled) {
          s.destroy();
          return;
        }
        created = s;
        setScene(s);
      },
      () => {
        // No Canvas: the arrival order still shows as a list.
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
      created?.destroy();
      setScene(null);
    };
  }, []);

  const key = order ? (roundId ?? `${order.join(",")}|${startedAtMs}`) : null;
  const [photo, setPhoto] = useState<string | null>(null);
  const start = settlesAt ? Date.parse(settlesAt) - durationMs : startedAtMs;
  const round = sceneIndex(roundId ?? "");
  useEffect(() => {
    const paint = (progress: number) => scene?.render({ order, progress, round, variant, reduced });
    if (key === null || !order) {
      finishedFor.current = null;
      setPhoto(null);
      paint(0);
      return;
    }
    const finish = () => {
      if (finishedFor.current === key) return;
      finishedFor.current = key;
      setPhoto(key);
      finishRef.current?.();
    };
    if (failed) {
      finish();
      return;
    }
    if (!scene) return;
    const progressNow = () =>
      settled || reduced || start === null || finishedFor.current === key
        ? 1
        : trackProgress(nowRef.current(), start, durationMs);
    const initial = progressNow();
    paint(initial);
    if (initial >= 1) {
      finish();
      return;
    }
    const stop = scene.onFrame(() => {
      const progress = progressNow();
      paint(progress);
      if (progress >= 1) {
        stop();
        finish();
      }
    });
    return stop;
  }, [key, order, round, variant, start, settled, reduced, scene, failed, durationMs]);

  return (
    <section aria-label="Pista de carreras de animales con cinco carriles, del 1 al 5">
      <div
        ref={host}
        className="race-track arcade-film"
        data-scene={SCENES[variant]}
        hidden={failed}
      >
        {!failed && <SceneWipe wipe={wipe} names={SCENES} />}
      </div>
      {(failed || photo === key) && order ? (
        <ol className={failed ? "race-track-fallback" : "arcade-sr"} aria-label="Orden de llegada">
          {order.map((animal) => (
            <li key={animal}>{animalName(animal)}</li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}
