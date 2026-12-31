import { GuacharasaurioFigure } from "../crash/GuacharasaurioFigure";
import { PlaneFigure } from "../crash/PlaneFigure";

/** Ids of the mini games, as the hub lists them. */
export type MiniGameId = "chicken-road" | "dino-crash" | "aviator";

/** The chicken of Cruza la Calle, 64×64. */
export function Chicken({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 64"
      fill="none"
      stroke="#141414"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M33 14c-1-4 2-7 5-6 1-3 6-3 6 1 3 0 4 4 1 6" fill="#ff5a36" />
      <path
        d="M20 30c0-9 8-16 17-16 8 0 14 7 14 15v5c0 10-8 17-18 17-10 0-18-7-18-15 0-3 2-6 5-6z"
        fill="#ffffff"
      />
      <path d="M51 25l9 3-9 4z" fill="#ffc933" strokeWidth="2.5" />
      <circle cx="43" cy="23" r="2.4" fill="#141414" stroke="none" />
      <path d="M24 35c4 5 11 5 14 0" />
      <path d="M29 51v8M38 51v8M26 59h6M35 59h6" />
    </svg>
  );
}

/** A car seen from above, 32×52; `color` paints the body. */
export function Car({ color = "#ff5a36", className }: { color?: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 52" aria-hidden="true">
      <rect x="1" y="10" width="5" height="10" rx="2" fill="#141414" />
      <rect x="26" y="10" width="5" height="10" rx="2" fill="#141414" />
      <rect x="1" y="34" width="5" height="10" rx="2" fill="#141414" />
      <rect x="26" y="34" width="5" height="10" rx="2" fill="#141414" />
      <rect
        x="4"
        y="3"
        width="24"
        height="46"
        rx="8"
        fill={color}
        stroke="#141414"
        strokeWidth="3"
      />
      <rect
        x="8"
        y="12"
        width="16"
        height="9"
        rx="2"
        fill="#fff"
        stroke="#141414"
        strokeWidth="2"
      />
      <rect
        x="8"
        y="33"
        width="16"
        height="7"
        rx="2"
        fill="#fff"
        stroke="#141414"
        strokeWidth="2"
      />
    </svg>
  );
}

/** The goal flag on its pole, 24×40; the cloth waves. */
function Flag() {
  return (
    <svg
      className="mini-road-flag"
      viewBox="0 0 24 40"
      fill="none"
      stroke="#141414"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 4v34" strokeWidth="3" />
      <path className="mini-road-flag-cloth" d="M5 5h15l-4 6 4 6H5z" fill="#ff5a36" />
    </svg>
  );
}

/** The multiplier each lane pays, as on the real road. */
const ROAD_LANES = ["1,20x", "1,50x", "1,87x"];

/**
 * Cruza la Calle: sidewalk, three lanes with their multipliers, a crosswalk and the goal. The
 * chicken hops across while the cars drive by; the CSS times both so that they never meet.
 */
function RoadPanel() {
  return (
    <div className="mini-road" aria-hidden="true">
      <span className="mini-road-curb" />
      {ROAD_LANES.map((label) => (
        <span key={label} className="mini-road-lane">
          <span className="mini-road-mult">{label}</span>
        </span>
      ))}
      <span className="mini-road-goal">
        <Flag />
      </span>
      <span className="mini-road-zebra" />
      <span className="mini-road-car is-lane-1">
        <Car className="mini-road-art" color="#ff5a36" />
      </span>
      <span className="mini-road-car is-lane-2">
        <Car className="mini-road-art" color="#fff" />
      </span>
      <span className="mini-road-car is-lane-3 is-up">
        <Car className="mini-road-art" color="#ffc933" />
      </span>
      <span className="mini-road-chicken">
        <span className="mini-road-hop">
          <Chicken className="mini-road-art" />
        </span>
      </span>
    </div>
  );
}

/** The ticket and its live scene use the same actor in a fixed pose. */
export function MiniGameArt({ id }: { id: MiniGameId }) {
  if (id === "chicken-road") return <RoadPanel />;
  return (
    <div aria-hidden="true" className="ticket-art" data-game={id}>
      <svg className="ticket-figure" viewBox="0 0 332 222" aria-hidden="true">
        {id === "aviator" ? (
          <>
            <path d="M50 134Q-20 170-130 187" stroke="white" strokeWidth="8" fill="none" />
            <PlaneFigure />
          </>
        ) : (
          <GuacharasaurioFigure time={0.187} />
        )}
      </svg>
    </div>
  );
}
