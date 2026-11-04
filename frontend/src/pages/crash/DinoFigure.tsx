/**
 * The Dino Crash character: an original bipedal-dinosaur silhouette (big head with an open jaw,
 * long raised tail, strong hind legs, short arm). It lives apart from the scene so the character
 * can be redrawn or swapped without touching the stage. Contract with `DinoStage` and `crash.css`:
 * drawn in its own 200×120 box facing right, spanning x 14–162 with the feet on y = 100; the hind
 * legs carry `crash-dino-leg-a` and `crash-dino-leg-b` for the run cycle; `crash-dino` and
 * `crash-dino-eye` set the fills.
 */
export function DinoFigure() {
  return (
    <g className="crash-dino-figure">
      <g className="crash-dino">
        {/* Long raised tail */}
        <path d="M14 54 L66 76 L60 86 L20 70 Z" />
        {/* Body */}
        <ellipse cx="88" cy="74" rx="34" ry="20" />
        {/* Neck, head and open jaw facing right */}
        <path d="M110 64 Q114 42 140 44 L162 48 L150 56 L162 61 L140 63 Q124 63 118 82 Z" />
        {/* Short arm */}
        <rect x="110" y="72" width="13" height="5" rx="2.5" />
        {/* Hind legs (animated while running) */}
        <g className="crash-dino-leg crash-dino-leg-a">
          <path d="M78 90 L88 90 L90 100 L80 100 Z" />
        </g>
        <g className="crash-dino-leg crash-dino-leg-b">
          <path d="M96 90 L106 90 L108 100 L98 100 Z" />
        </g>
      </g>
      {/* Eye, drawn last so it sits on top of the head */}
      <circle className="crash-dino-eye" cx="149" cy="52" r="3" />
    </g>
  );
}
