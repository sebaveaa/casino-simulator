import { type CSSProperties, useLayoutEffect, useRef, useState } from "react";
import { GuacharasaurioFigure, ROAD_SPEED, STRIDE_SECONDS } from "./GuacharasaurioFigure";
import { MeteorShower } from "./MeteorShower";
import { PlaneFigure } from "./PlaneFigure";
import { LandingGear, PlaneLanding } from "./PlaneLanding";
import { Scenery } from "./Scenery";
import {
  climbAt,
  flightProgress,
  groundContact,
  type Landing,
  landingFor,
  paceOf,
  skyLayers,
  smooth,
} from "./stageMotion";
import type { CrashStageProps } from "./stageTypes";

// The stage clock only drives artwork. Preserve the stride and propeller angle across impact.
function useMotion(phase: CrashStageProps["phase"]) {
  const [frame, setFrame] = useState({ time: 0, elapsed: 0, reduced: false });
  const flightStart = useRef<number | null>(null);
  useLayoutEffect(() => {
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const start = performance.now();
    if (phase !== "impact" || flightStart.current === null) flightStart.current = start;
    const origin = flightStart.current;
    let handle = 0;
    function tick(now: number) {
      const elapsed = Math.max(0, (now - start) / 1000);
      setFrame({ time: Math.max(0, (now - origin) / 1000), elapsed, reduced: false });
      if (phase !== "cap" && (phase !== "impact" || elapsed < 2.8))
        handle = requestAnimationFrame(tick);
    }
    function update() {
      cancelAnimationFrame(handle);
      if (media?.matches) setFrame({ time: 0, elapsed: 2.5, reduced: true });
      else tick(performance.now());
    }
    update();
    media?.addEventListener?.("change", update);
    return () => {
      cancelAnimationFrame(handle);
      media?.removeEventListener?.("change", update);
    };
  }, [phase]);
  return frame;
}

function Footprints({ time }: { time: number }) {
  const t = (time / STRIDE_SECONDS + 0.1) % 1;
  return (
    <g fill="#fff1bd">
      {[0, 0.5].map((offset) => {
        const age = (t + offset + 0.78) % 1;
        const x = 145 + offset * 42 - age * ROAD_SPEED * STRIDE_SECONDS;
        return (
          <g
            key={offset}
            opacity={(1 - age) ** 1.7}
            transform={`translate(${x} ${208 - age * 23})`}
          >
            <circle cx="-17" r={4 + age * 12} />
            <circle cx="-3" cy={-age * 24} r={3 + age * 11} />
            <circle cx="-32" cy={-age * 36} r={2 + age * 5} />
          </g>
        );
      })}
    </g>
  );
}

function Motion({
  plane,
  phase,
  ending,
  climb,
}: {
  ending: Landing;
  climb: number;
  plane: boolean;
  phase: CrashStageProps["phase"];
}) {
  const { time, elapsed, reduced } = useMotion(phase);
  const svg = useRef<SVGSVGElement>(null);
  const impact = phase === "impact";
  const hit = impact ? elapsed : -1;
  const running = phase === "flying" && !reduced;
  const stopped = Math.max(0, hit);
  const runTime = time - stopped;
  const slump = smooth(hit / 0.22);
  const flash = elapsed - groundContact;
  const runway = ending === "runway";
  const destination = runway
    ? "var(--crash-travel) + 0.09"
    : ending === "water"
      ? "0.59"
      : "clamp(0.72, var(--crash-travel), 0.84)";
  const lift = ending === "parachute" ? "-73%" : "0%";
  const airborne = reduced ? Number(phase !== "waiting" && !runway) : smooth(climb / 0.16);
  const pitch = 12 - 23 * airborne + (reduced ? 0 : 3 * climb);
  const follow = runway
    ? 1 - (1 - Math.min(1, elapsed / 0.55)) ** 2
    : smooth(elapsed / (ending === "parachute" ? 1.35 : 0.9));
  const speed = phase === "waiting" ? 215 : 690;
  const angle = reduced
    ? 13
    : 13 +
      (impact
        ? time - elapsed + Math.min(elapsed, 0.7) * (1 - Math.min(elapsed, 0.7) / 1.4)
        : time) *
        speed;
  // Match the scrolling texture to the planted foot even when the two SVG viewports differ.
  useLayoutEffect(() => {
    if (plane) return;
    const root = svg.current?.closest(".crash-scene");
    const ground = root?.querySelector<SVGSVGElement>(".crash-scenery");
    const art = svg.current;
    if (!root || !ground || !art || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (!root.clientWidth) return;
      const ratio =
        (1000 * Math.min(art.clientWidth / 332, art.clientHeight / 222)) / root.clientWidth;
      ground.style.setProperty("--road-scale", String(ratio));
    });
    observer.observe(art);
    return () => observer.disconnect();
  }, [plane]);
  useLayoutEffect(() => {
    if (!plane)
      svg.current
        ?.closest(".crash-scene")
        ?.querySelector<SVGSVGElement>(".crash-scenery")
        ?.style.setProperty(
          "--distance",
          String(phase === "waiting" ? 0 : Math.max(0, runTime) * ROAD_SPEED),
        );
  }, [plane, runTime, phase]);
  return (
    <svg
      ref={svg}
      viewBox="0 0 332 222"
      preserveAspectRatio="xMidYMax meet"
      aria-hidden="true"
      style={
        impact && plane
          ? {
              transform: `translate(calc(1cqw * var(--run) * (${destination} - var(--crash-travel)) * ${follow}), calc((${lift} - var(--lift)) * ${follow}))`,
            }
          : undefined
      }
    >
      {impact && !plane && (
        <rect
          x="-1400"
          y="-850"
          width="3000"
          height="1600"
          fill="#871237"
          opacity={(1 - smooth((elapsed - 0.52) / 0.82)) * 0.32}
        />
      )}
      {impact && !plane && flash >= 0 && flash < 0.31 && (
        <rect
          x="-1400"
          y="-850"
          width="3000"
          height="1600"
          fill="#ffea91"
          opacity={0.39 * (1 - smooth(flash / 0.31))}
        />
      )}
      {plane ? (
        <>
          <g
            fill="none"
            stroke="white"
            strokeLinecap="round"
            opacity={airborne * (impact ? 1 - smooth(elapsed / 0.14) : 1)}
            transform={`translate(${impact ? -230 * elapsed : 0} ${Math.sin(time * 3) * 3})`}
          >
            <path d="M57 151Q-43 191 -197 228" strokeWidth="9" opacity=".88" />
            <path d="M31 148Q-52 184 -130 196" strokeWidth="3" />
            <path d="M8 186l-53 18" strokeWidth="4" />
            {running && (
              <path
                d={`M38 161L${-62 + 17 * Math.sin(time * 41)} 190L29 136Z`}
                fill="#ffcf35"
                stroke="#ff5736"
                strokeWidth="6"
              />
            )}
          </g>
          {impact ? (
            <PlaneLanding
              time={time}
              elapsed={elapsed}
              ending={ending}
              angle={angle}
              pitch={pitch}
              airborne={airborne}
            />
          ) : (
            <g
              transform={`translate(0 ${airborne * Math.sin(time * 3) * 4}) rotate(${pitch + airborne * Math.sin(time * 2) * 1.5} 166 111)`}
            >
              <LandingGear retraction={airborne} />
              <PlaneFigure angle={angle} fast={running} />
            </g>
          )}
        </>
      ) : (
        <>
          {impact && <MeteorShower time={elapsed} behind />}
          <ellipse
            cx={166 - 5 * slump}
            cy="212"
            rx={107 + 46 * slump}
            ry="6"
            fill="#241935"
            opacity=".55"
          />
          {running && <Footprints time={time} />}
          <g transform={`translate(${-12 * slump} 0)`}>
            <GuacharasaurioFigure time={time} running={running} hit={hit} />
          </g>
          {impact && <MeteorShower time={elapsed} />}
        </>
      )}
      {phase === "cap" && (
        <g transform={plane ? "translate(-36 78)" : "translate(349 38)"}>
          <g className="crash-cap-burst" stroke="#19152c" strokeWidth="4" fill="#ffdb32">
            <path d="M0-36L10-10L34 0L10 9L0 36L-10 9L-34 0L-10-10Z" />
            <path d="M-56-18L-51-4L-38 1L-51 6L-56 20L-61 6L-74 1L-61-4Z" fill="#90ffe5" />
          </g>
        </g>
      )}
    </svg>
  );
}
type PanoramaProps = CrashStageProps & { world: "plane" | "dino" };

export function Panorama({ world, phase, hundredths, roundId }: PanoramaProps) {
  const plane = world === "plane";
  const progress = phase === "waiting" ? 0 : flightProgress(hundredths);
  const travel = plane ? progress : 1 - (1 - progress) ** 3;
  const climb = plane ? climbAt(travel) : 0;
  const ending = landingFor(roundId, climb, hundredths);
  const sky = plane ? skyLayers(phase === "waiting" ? 100 : hundredths) : undefined;
  return (
    <div
      className={`crash-scene crash-scene-${world}`}
      style={{ "--crash-travel": travel, "--climb": climb, ...sky } as CSSProperties}
      data-phase={phase}
      data-pace={paceOf(hundredths)}
      data-ending={phase === "impact" ? (plane ? ending : "shower") : undefined}
      aria-hidden="true"
    >
      <Scenery plane={plane} />
      <div className="crash-sun" />
      {plane ? (
        <>
          <svg className="crash-satellite" viewBox="0 0 176 112" aria-hidden="true">
            <g
              stroke="#141733"
              strokeWidth="4"
              strokeLinejoin="round"
              transform="rotate(-19 88 56)"
            >
              <path d="M7 37H169V75H7Z" fill="#4957b8" />
              <path
                stroke="#93daff"
                strokeWidth="2"
                d="M23 39V73M40 39V73M57 39V73M119 39V73M136 39V73M153 39V73M9 56H167"
              />
              <path d="M68 29H108V86H68Z" fill="#ffbc44" />
              <path d="M68 66H108V78H68ZM86 28V9M69 12Q88 43 107 12Z" fill="#fff1d7" />
              <circle cx="88" cy="47" r="8" fill="#ff5b50" />
            </g>
          </svg>
          <svg className="crash-balloon" viewBox="0 0 94 128" aria-hidden="true">
            <g stroke="#251e47" strokeWidth="4" strokeLinejoin="round">
              <path d="M32 90L39 114H55L62 90M36 111H58L55 125H39Z" fill="#e2994e" />
              <path d="M34 98C-20 47 4 3 47 3S114 47 60 98Z" fill="#ff5145" />
              <path d="M40 98C14 40 27 3 47 3S80 40 54 98Z" fill="#ffda4c" />
            </g>
          </svg>
        </>
      ) : (
        <>
          <i className="sky-streak" />
          <i className="sky-streak" />
        </>
      )}
      <div className="crash-actor">
        <Motion key={roundId} ending={ending} phase={phase} plane={plane} climb={climb} />
      </div>
    </div>
  );
}
