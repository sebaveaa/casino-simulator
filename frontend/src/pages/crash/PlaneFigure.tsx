/**
 * Despegue's passenger jet, side view with the nose to the right. One drawing for the stage
 * (`PlaneStage`) and the heading badge, so both show the same plane; its colors live in
 * `crash.css`.
 * Contract: drawn in its own box spanning x −3 to 51 and y 2 to 29, centered near (26, 16).
 */
export function PlaneFigure() {
  return (
    <g className="crash-plane">
      {/* Tail fin and stabiliser */}
      <path className="crash-plane-tail" d="M5 13 L0 2 L15 11 Z" />
      <path className="crash-plane-tail" d="M3 16 L-3 22 L10 17 Z" />
      {/* Fuselage, nose to the right */}
      <path d="M4 14 Q4 9 13 9 L39 9 Q49 10 51 14 Q49 18 39 19 L13 19 Q4 19 4 14 Z" />
      {/* Swept wing */}
      <path className="crash-plane-wing" d="M24 18 L12 29 L32 19 Z" />
      {/* Windows */}
      <circle className="crash-plane-window" cx="18" cy="13" r="1.4" />
      <circle className="crash-plane-window" cx="24" cy="13" r="1.4" />
      <circle className="crash-plane-window" cx="30" cy="13" r="1.4" />
      <circle className="crash-plane-window" cx="36" cy="13" r="1.4" />
      {/* Cockpit */}
      <path className="crash-plane-window" d="M44 11 Q48 11 49 14 L44 14 Z" />
    </g>
  );
}
