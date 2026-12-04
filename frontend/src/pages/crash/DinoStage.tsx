import type { CSSProperties } from "react";
import { GuacharasaurioFigure } from "./GuacharasaurioFigure";
import { flightProgress, paceOf } from "./stageMotion";
import type { CrashStageProps } from "./stageTypes";

/** Rolling hills of the far layer (cx, cy, rx, ry), repeated every 320 units as it scrolls. */
const HILLS: [number, number, number, number][] = [
  [40, 154, 72, 30],
  [150, 158, 84, 34],
  [262, 152, 70, 28],
];
/** Cacti of the middle layer, by x; repeated every 320 units too. */
const CACTI = [70, 236];
const REPEATS = [0, 320];
/** Ground dashes every 40 units, enough to cover the view while the strip slides by one period. */
const GROUND_DASHES = Array.from({ length: 10 }, (_, index) => `M${index * 40} 166h16`).join("");

/** A cactus standing on the horizon at `x`: ink outline, chalk inside. */
const cactusPath = (x: number) => `M${x} 150v-24M${x} 138h-7v-7M${x} 134h7v-9`;

/** Confetti of the safe finish: x, color and a delay so the pieces fall one after another. */
const CONFETTI = [
  { x: 24, tone: "tomato", delay: 0 },
  { x: 58, tone: "ink", delay: 0.5 },
  { x: 96, tone: "chalk", delay: 0.2 },
  { x: 132, tone: "tomato", delay: 0.9 },
  { x: 170, tone: "ink", delay: 0.35 },
  { x: 204, tone: "chalk", delay: 0.75 },
  { x: 238, tone: "tomato", delay: 0.15 },
  { x: 268, tone: "ink", delay: 0.6 },
  { x: 300, tone: "chalk", delay: 1.05 },
];

/** Where the runner's left edge runs: from the start line to past the middle as the round climbs. */
const RUN_FROM = 16;
const RUN_LENGTH = 150;

/**
 * Guacharasaurio scene (internal id `dino-crash`): the Guacharasaurio runs over a scrolling ground,
 * past cacti and hills, and moves ahead as the multiplier climbs; the scenery runs faster from 2.00x
 * and 5.00x. A meteor falls on the impact, and a cap is a safe finish with a flag and confetti. The
 * character itself is `GuacharasaurioFigure`.
 * Decorative, so the whole SVG is `aria-hidden`; the status text and the multiplier carry the
 * meaning for assistive tech.
 */
export function DinoStage({ phase, hundredths }: CrashStageProps) {
  const x = RUN_FROM + flightProgress(hundredths) * RUN_LENGTH;
  const runnerStyle: CSSProperties = { transform: `translate(${x.toFixed(1)}px, 70px)` };

  return (
    <div className="crash-scene crash-scene-dino" data-phase={phase} data-pace={paceOf(hundredths)}>
      <svg
        viewBox="0 0 320 180"
        className="crash-scene-svg"
        aria-hidden="true"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle className="crash-sun" cx="52" cy="44" r="20" strokeWidth="3" />

        <g className="crash-hills">
          {REPEATS.flatMap((offset) =>
            HILLS.map(([cx, cy, rx, ry]) => (
              <ellipse key={`${offset}-${cx}`} cx={cx + offset} cy={cy} rx={rx} ry={ry} />
            )),
          )}
        </g>

        <g className="crash-cacti" fill="none">
          {REPEATS.flatMap((offset) =>
            CACTI.map((cactus) => (
              <g key={`${offset}-${cactus}`}>
                <path
                  className="crash-cactus-edge"
                  d={cactusPath(cactus + offset)}
                  strokeWidth="8"
                />
                <path className="crash-cactus" d={cactusPath(cactus + offset)} strokeWidth="4" />
              </g>
            )),
          )}
        </g>

        {/* Ground */}
        <rect className="crash-ground" x="0" y="150" width="320" height="30" />
        <path className="crash-ground-edge" d="M0 150H320" strokeWidth="3" />
        <path className="crash-ground-dashes" d={GROUND_DASHES} strokeWidth="4" />

        {/* The safe finish: a checkered flag at the end of the run */}
        {phase === "cap" && (
          <g className="crash-finish">
            <path className="crash-finish-pole" d="M292 150V100" strokeWidth="3" />
            <path className="crash-finish-cloth" d="M293 101h24v16h-24z" strokeWidth="2.5" />
            <path
              className="crash-finish-checks"
              d="M293 101h6v4h-6zM305 101h6v4h-6zM299 105h6v4h-6zM311 105h6v4h-6zM293 109h6v4h-6zM305 109h6v4h-6zM299 113h6v4h-6zM311 113h6v4h-6z"
            />
          </g>
        )}

        {/* The runner: speed lines and dust behind, then the character, in its own 200×120 box. */}
        <g className="crash-dino-runner" style={runnerStyle}>
          <g transform="scale(0.8)">
            <g className="crash-speed" strokeWidth="4">
              <path d="M6 62h-26M2 78h-34M8 94h-20" />
            </g>
            <g className="crash-dust">
              <circle className="crash-dust-puff" cx="74" cy="98" r="5" />
              <circle className="crash-dust-puff" cx="92" cy="99" r="4" />
              <circle className="crash-dust-puff" cx="66" cy="96" r="3" />
            </g>
            <GuacharasaurioFigure />
          </g>
        </g>

        {/* Meteor, on impact: it falls onto the Guacharasaurio's back and bursts. */}
        {phase === "impact" && (
          <g transform={`translate(${(x + 72).toFixed(1)} 112)`}>
            <g className="crash-meteor">
              <path
                className="crash-meteor-trail"
                d="M6 -6l40 -40M-2 -10l34 -40M10 2l40 -30"
                strokeWidth="5"
              />
              <circle className="crash-meteor-rock" r="11" strokeWidth="3" />
              <path className="crash-meteor-crack" d="M-5 -3l4 3M3 4l4 -2" strokeWidth="2" />
            </g>
            <g className="crash-blast">
              <circle className="crash-blast-ring" r="18" strokeWidth="3" />
              <polygon
                className="crash-blast-star"
                points="0,-30 6,-17 18,-24 15,-10 29,-8 18,1 27,13 13,14 13,28 2,20 -9,30 -11,16 -25,18 -18,5 -30,-3 -17,-9 -23,-22 -9,-17"
                strokeWidth="3"
              />
              <circle className="crash-blast-core" r="9" />
            </g>
          </g>
        )}

        {phase === "cap" && (
          <g className="crash-confetti">
            {CONFETTI.map((piece) => (
              <rect
                key={piece.x}
                className={`crash-confetti-piece is-${piece.tone}`}
                x={piece.x}
                y="-12"
                width="6"
                height="10"
                rx="1.5"
                style={{ animationDelay: `${piece.delay}s` }}
              />
            ))}
          </g>
        )}
      </svg>
    </div>
  );
}
