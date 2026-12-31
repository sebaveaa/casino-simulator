import { useEffect, useState } from "react";
import { prefersReducedMotion } from "../roulette/motion";
import "./arcade.css";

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

export function Scenery({
  names,
  selected,
  onChange,
}: {
  names: string[];
  selected: number;
  onChange: (i: number) => void;
}) {
  return (
    <fieldset className="arcade-scenes" aria-label="Escenario">
      {names.map((name, i) => (
        <button type="button" key={name} aria-pressed={selected === i} onClick={() => onChange(i)}>
          {name}
        </button>
      ))}
    </fieldset>
  );
}
