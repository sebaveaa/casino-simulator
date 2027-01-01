import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "../roulette/motion";
import "./arcade.css";

/** Total duration of the scenery wipe transition, in milliseconds. */
export const WIPE_MS = 460;

export function useReducedMotion() {
  const [reduced, setReduced] = useState(prefersReducedMotion);
  useEffect(() => {
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const change = () => setReduced(prefersReducedMotion());
    media?.addEventListener?.("change", change);
    return () => media?.removeEventListener?.("change", change);
  }, []);
  return reduced;
}

/**
 * Selects scenery automatically per round while preserving the exact landscape on reconnect.
 * The first observed round snaps immediately without a wipe; subsequent round changes that switch
 * scenery play a short wipe whose midpoint swaps the underlying canvas.
 */
export function useAutoScene(roundKey: string | null, target: number, reduced: boolean) {
  const [scene, setScene] = useState(target);
  const [wipe, setWipe] = useState<{ key: number; labelIndex: number } | null>(null);
  const seenRound = useRef<string | null>(roundKey);
  const shown = useRef(scene);
  const counter = useRef(0);
  shown.current = scene;

  useEffect(() => {
    if (!roundKey) return;
    const previous = seenRound.current;
    seenRound.current = roundKey;

    // Initial load or reconnect: snap straight to this round's scenery with no wipe.
    if (previous === null || previous === roundKey) {
      setWipe(null);
      setScene(target);
      return;
    }

    if (target === shown.current || reduced) {
      setWipe(null);
      setScene(target);
      return;
    }

    counter.current += 1;
    setWipe({ key: counter.current, labelIndex: target });
    const swap = window.setTimeout(() => setScene(target), WIPE_MS / 2);
    const done = window.setTimeout(() => setWipe(null), WIPE_MS);
    return () => {
      window.clearTimeout(swap);
      window.clearTimeout(done);
    };
  }, [roundKey, target, reduced]);

  return { scene, wipe };
}

export function SceneWipe({
  wipe,
  names,
}: {
  wipe: { key: number; labelIndex: number } | null;
  names: readonly string[];
}) {
  if (!wipe) return null;
  const label = names[wipe.labelIndex] ?? "";
  return (
    <div key={wipe.key} className="arcade-wipe" aria-hidden="true" data-wipe-target={label}>
      <div className="arcade-wipe-band">
        <span className="arcade-wipe-badge">{label}</span>
      </div>
    </div>
  );
}
