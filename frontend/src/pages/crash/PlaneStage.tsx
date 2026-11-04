import type { CSSProperties } from "react";
import { flightProgress } from "./stageMotion";
import type { CrashStageProps } from "./stageTypes";

// The flight curve, in the 320×180 scene: from the runway at (24, 160), `SPAN_X` to the right and
// up to `SPAN_Y`, bending upward like a growth chart. `q` runs from 0 (1.00x) to 1 (the cap).
const ORIGIN_X = 24;
const ORIGIN_Y = 160;
const SPAN_X = 250;
const SPAN_Y = 120;
const BEND = 1.8;
const curveX = (q: number) => ORIGIN_X + q * SPAN_X;
const curveY = (q: number) => ORIGIN_Y - q ** BEND * SPAN_Y;

const SAMPLES = 120;
const POINTS = Array.from({ length: SAMPLES + 1 }, (_, index) => {
  const q = index / SAMPLES;
  return [curveX(q), curveY(q)] as const;
});
const point = ([x, y]: readonly [number, number]) => `${x.toFixed(1)} ${y.toFixed(1)}`;
/** The whole curve; the page reveals it up to the live multiplier with a dash offset. */
const CURVE_PATH = `M${POINTS.map(point).join("L")}`;
/** Length of the curve from the start to each sample, for the dash offset. */
const LENGTHS = POINTS.reduce<number[]>((lengths, [x, y], index) => {
  const previous = POINTS[index - 1];
  const step = previous ? Math.hypot(x - previous[0], y - previous[1]) : 0;
  lengths.push((lengths[index - 1] ?? 0) + step);
  return lengths;
}, []);
const TOTAL_LENGTH = LENGTHS[SAMPLES] ?? 1;

/** Share of the curve's length drawn at progress `q`. */
function drawnShare(q: number): number {
  const at = q * SAMPLES;
  const index = Math.min(SAMPLES - 1, Math.floor(at));
  const from = LENGTHS[index] ?? 0;
  const to = LENGTHS[index + 1] ?? from;
  return (from + (to - from) * (at - index)) / TOTAL_LENGTH;
}

/** The faint area under the curve, up to progress `q`. */
function areaPath(q: number): string {
  const drawn = POINTS.filter((_, index) => index / SAMPLES < q);
  const tip = [curveX(q), curveY(q)] as const;
  return `M${[...drawn, tip].map(point).join("L")}L${tip[0].toFixed(1)} ${ORIGIN_Y}Z`;
}

/** Heading of the plane at progress `q`, in degrees (negative climbs). */
function heading(q: number): number {
  const slope = BEND * q ** (BEND - 1) * (SPAN_Y / SPAN_X);
  return -4 - (Math.atan(slope) * 180) / Math.PI;
}

/** Stars of the night sky: x, y and radius. */
const STARS: [number, number, number][] = [
  [18, 22, 1.4],
  [60, 40, 1.8],
  [96, 14, 1.2],
  [138, 32, 1.6],
  [176, 12, 1.2],
  [212, 44, 1.8],
  [246, 18, 1.4],
  [300, 30, 1.6],
  [282, 84, 1.2],
  [36, 92, 1.4],
  [124, 70, 1.2],
];
/** Clouds drifting by in the back, repeated every 420 units as they slide. */
const SKY_CLOUDS = [40, 230, 460, 650];
/** Runway lights, from the start of the strip. */
const RUNWAY_LIGHTS = [12, 40, 68, 96, 124];
/** Plane positions are written once per multiplier value; the CSS transition fills the gaps. */
const px = (value: number) => `${value.toFixed(1)}px`;

/**
 * Despegue scene: an original side-view passenger jet climbs the flight curve, which grows up to
 * the live multiplier over a night sky. It sits on the runway before takeoff, flies off out of the
 * frame on the impact, and climbs into a cloud on the cap. Decorative, so the whole SVG is
 * `aria-hidden`; the status text and the multiplier carry the meaning for assistive tech.
 */
export function PlaneStage({ phase, hundredths }: CrashStageProps) {
  const q = flightProgress(hundredths);
  const tipX = curveX(q);
  const tipY = curveY(q);
  const planeStyle: CSSProperties = {
    transform: `translate(${px(tipX)}, ${px(tipY)}) rotate(${heading(q).toFixed(1)}deg)`,
  };
  const curveStyle: CSSProperties = { strokeDashoffset: (1 - drawnShare(q)).toFixed(4) };

  return (
    <div className="crash-scene crash-scene-plane" data-phase={phase}>
      <svg
        viewBox="0 0 320 180"
        className="crash-scene-svg"
        aria-hidden="true"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          className="crash-grid"
          d="M0 40H320M0 80H320M0 120H320M40 0V180M100 0V180M160 0V180M220 0V180M280 0V180"
          strokeWidth="1.5"
        />
        <g className="crash-stars">
          {STARS.map(([x, y, r], index) => (
            <circle
              key={`${x}-${y}`}
              className="crash-star"
              cx={x}
              cy={y}
              r={r}
              style={{ animationDelay: `${index * -0.41}s` }}
            />
          ))}
        </g>
        <g className="crash-sky-clouds">
          {SKY_CLOUDS.map((x, index) => (
            <g key={x} transform={`translate(${x} ${index % 2 === 0 ? 112 : 64})`}>
              <circle cx="0" cy="6" r="10" />
              <circle cx="14" cy="0" r="14" />
              <circle cx="30" cy="6" r="9" />
            </g>
          ))}
        </g>

        {/* The runway the plane waits on */}
        <path className="crash-runway" d="M0 168H140" strokeWidth="3" />
        <g className="crash-runway-lights">
          {RUNWAY_LIGHTS.map((x) => (
            <circle key={x} className="crash-light" cx={x} cy="174" r="2" />
          ))}
        </g>

        {/* The climb curve, revealed up to the live multiplier */}
        <path className="crash-area" d={areaPath(q)} />
        <path
          className="crash-curve"
          d={CURVE_PATH}
          pathLength={1}
          fill="none"
          strokeWidth="5"
          style={curveStyle}
        />

        {/* Passenger jet, drawn nose-right around its middle; the outer group flies it. */}
        <g className="crash-plane-pos" style={planeStyle}>
          {phase === "impact" && (
            <path className="crash-whoosh" d="M-34 -8h-22M-30 2h-30M-34 12h-18" strokeWidth="3" />
          )}
          <g className="crash-plane-bob">
            <g className="crash-plane" transform="translate(-26 -16)">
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
          </g>
        </g>

        {/* The cloud the plane climbs into on a cap */}
        {phase === "cap" && (
          <g transform={`translate(${tipX.toFixed(1)} ${tipY.toFixed(1)})`}>
            <circle className="crash-cloud-glow" r="36" />
            <g className="crash-cloud">
              <circle cx="0" cy="-2" r="15" />
              <circle cx="-16" cy="5" r="10" />
              <circle cx="15" cy="6" r="11" />
              <circle cx="0" cy="9" r="10" />
            </g>
          </g>
        )}
      </svg>
    </div>
  );
}
