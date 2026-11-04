import type { ReactNode } from "react";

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

/** Ground dashes, wider than any card so the scroll never shows an edge; one every 40 units. */
const GROUND_DASHES = Array.from({ length: 40 }, (_, index) => `M${index * 40 - 600} 188h14`).join(
  "",
);

/**
 * The Dino Crash character on the hub card, kept apart from the scene so it can be swapped alone.
 * Contract with `DinoPanel` and the hub CSS: drawn facing right in its own box, about 86×104 from
 * the origin, with the feet on y = 104; the legs carry `mini-dino-leg` (`is-back`, `is-front`) for
 * the stride and the group `mini-dino` for the bob. Inherits the ink stroke of its SVG.
 */
function HubDinoFigure() {
  return (
    <g className="mini-dino">
      <path d="M20 70L2 60l6 16 18 2" fill="#fff" />
      <path d="M50 38v16H40c-14 0-24 9-24 22v2c0 9 7 14 16 14h18c12 0 18-9 18-20V38z" fill="#fff" />
      <path className="mini-dino-leg is-back" d="M34 92v12h5" />
      <path className="mini-dino-leg is-front" d="M54 92v12h5" />
      <path d="M66 70h8" />
      <rect x="46" y="14" width="38" height="26" rx="7" fill="#fff" />
      <circle cx="72" cy="24" r="3" fill="#141414" stroke="none" />
      <path d="M64 33h14" />
    </g>
  );
}

/**
 * Dino Crash: the dino runs over the scrolling sun ground, past the hills, while the ink meteor
 * burns above. Bottom-aligned, so the feet stay on the ground at any card width.
 */
function DinoPanel() {
  return (
    <div className="mini-scene" aria-hidden="true">
      <svg
        className="mini-scene-art"
        aria-hidden="true"
        viewBox="0 0 320 210"
        preserveAspectRatio="xMidYMax meet"
        fill="none"
        stroke="#141414"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <g className="mini-dino-hills" stroke="none">
          <ellipse cx="-150" cy="178" rx="120" ry="40" />
          <ellipse cx="30" cy="176" rx="100" ry="38" />
          <ellipse cx="190" cy="182" rx="130" ry="42" />
          <ellipse cx="340" cy="174" rx="90" ry="34" />
          <ellipse cx="500" cy="180" rx="120" ry="40" />
        </g>
        <rect
          className="mini-dino-ground"
          x="-600"
          y="168"
          width="1520"
          height="60"
          stroke="none"
        />
        <path d="M-600 168H920" />
        <path className="mini-dino-dashes" d={GROUND_DASHES} strokeWidth="4" />

        <g className="mini-dino-speed" stroke="#fff" strokeWidth="4">
          <path d="M44 118h26M30 134h34M50 150h18" />
        </g>

        <g className="mini-meteor">
          <g className="mini-meteor-flame" stroke="#ffc933" strokeWidth="5">
            <path d="M262 18l-26 26M278 30l-24 24M250 10l-20 20" />
          </g>
          <circle cx="222" cy="62" r="18" fill="#141414" />
          <path d="M212 56l6 4M224 70l6-2" stroke="#ff5a36" strokeWidth="2.5" />
        </g>

        <g transform="translate(96 66)">
          <HubDinoFigure />
        </g>

        <text
          className="mini-scene-mult"
          x="20"
          y="52"
          fill="#fff"
          stroke="#141414"
          strokeWidth="5"
          fontFamily="Space Mono, monospace"
          fontWeight="700"
          fontSize="30"
        >
          2,45x
        </text>
      </svg>
    </div>
  );
}

/** Stars of the night sky: x, y and radius. Some lie outside the view box, for wide cards. */
const STARS: [number, number, number][] = [
  [-90, 60, 2],
  [-40, 140, 1.6],
  [24, 24, 1.6],
  [86, 16, 2.2],
  [140, 44, 1.4],
  [176, 14, 2],
  [214, 100, 1.4],
  [292, 36, 2.2],
  [304, 128, 1.6],
  [150, 120, 1.4],
  [370, 70, 2],
  [420, 150, 1.6],
];

/** Despegue: the flight curve rises over the night grid, the sun plane at its tip, clouds drift. */
function PlanePanel() {
  return (
    <div className="mini-scene" aria-hidden="true">
      <svg
        className="mini-scene-art"
        aria-hidden="true"
        viewBox="0 0 320 210"
        fill="none"
        stroke="#141414"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          className="mini-plane-grid"
          d="M-400 50H720M-400 100H720M-400 150H720M40 -20V230M120 -20V230M200 -20V230M280 -20V230M-40 -20V230M360 -20V230"
          strokeWidth="1.5"
        />
        <g className="mini-plane-stars" stroke="none">
          {STARS.map(([x, y, r], index) => (
            <circle
              key={`${x}-${y}`}
              cx={x}
              cy={y}
              r={r}
              style={{ animationDelay: `${index * -0.37}s` }}
            />
          ))}
        </g>

        <g className="mini-cloud is-far">
          <circle cx="0" cy="150" r="12" />
          <circle cx="16" cy="144" r="15" />
          <circle cx="32" cy="152" r="10" />
        </g>
        <g className="mini-cloud is-near">
          <circle cx="0" cy="116" r="14" />
          <circle cx="18" cy="108" r="18" />
          <circle cx="38" cy="116" r="12" />
        </g>

        <path
          className="mini-plane-area"
          d="M40 186C130 182 196 146 236 84V196H40z"
          stroke="none"
        />
        <path className="mini-plane-glow" d="M40 186C130 182 196 146 236 84" strokeWidth="14" />
        <path d="M40 186C130 182 196 146 236 84" stroke="#ff5a36" strokeWidth="6" />

        <g transform="translate(248 70) rotate(-34)">
          <g className="mini-plane">
            <path d="M-20-6l-8-12h9l10 12z" fill="#ffc933" />
            <path d="M-24-6h30c9 0 14 3 14 6s-5 6-14 6h-30z" fill="#ffc933" />
            <path d="M-4 2l-12 18h9l16-18z" fill="#fff" />
            <circle cx="10" cy="-1" r="2.2" fill="#141414" stroke="none" />
          </g>
        </g>

        <text
          x="40"
          y="70"
          fill="#fff"
          stroke="none"
          fontFamily="Space Mono, monospace"
          fontWeight="700"
          fontSize="34"
        >
          3,42x
        </text>
      </svg>
    </div>
  );
}

const panels: Record<MiniGameId, ReactNode> = {
  "chicken-road": <RoadPanel />,
  "dino-crash": <DinoPanel />,
  aviator: <PlanePanel />,
};

/** Illustration of a mini game card's panel; decorative. */
export function MiniGameArt({ id }: { id: MiniGameId }) {
  return panels[id];
}
