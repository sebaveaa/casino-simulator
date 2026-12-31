import { type CSSProperties, useLayoutEffect, useRef, useState } from "react";
import { GuacharasaurioFigure, ROAD_SPEED, STRIDE_SECONDS } from "./GuacharasaurioFigure";
import { MeteorShower } from "./MeteorShower";
import { PlaneFigure } from "./PlaneFigure";
import { PlaneLanding } from "./PlaneLanding";
import { Scenery } from "./Scenery";
import {
  flightProgress,
  groundContact,
  headContact,
  type Landing,
  landingFor,
  paceOf,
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
}: {
  ending: Landing;
  plane: boolean;
  phase: CrashStageProps["phase"];
}) {
  const { time, elapsed, reduced } = useMotion(phase);
  const svg = useRef<SVGSVGElement>(null);
  const impact = phase === "impact";
  const hit = impact ? elapsed - headContact : -1;
  const running = (phase === "flying" || (impact && hit < 0)) && !reduced;
  const stopped = Math.max(0, hit);
  const runTime = time - stopped;
  const slump = smooth(hit / 0.22);
  const flash = elapsed - groundContact;
  // Pan back over open water even when the round ended at the far right.
  const pan = ending === "water" ? "var(--sea-pan, -10%)" : "0%";
  const lift = ending === "water" ? "var(--sea-lift, 19%)" : "var(--air-end, 15%)";
  const follow = smooth(elapsed / 0.9);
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
    const ground = root?.querySelector<SVGGElement>(".gravel");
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
        ?.querySelector<SVGGElement>(".gravel")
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
        impact
          ? {
              transform: plane
                ? `translate(calc((${pan} + var(--run) * (0.16 - var(--travel))) * ${follow}), calc((${lift} - var(--lift)) * ${follow}))`
                : `translateX(calc(var(--pan, 0%) * ${smooth(elapsed / 0.5)}))`,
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
          opacity={smooth(elapsed / 0.48) * (1 - smooth((elapsed - 1.52) / 0.82)) * 0.32}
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
            opacity={impact ? 1 - smooth(elapsed / 0.24) : 1}
            transform={`translate(${impact ? -230 * elapsed : 0} ${Math.sin(time * 3) * 3})`}
          >
            <path d="M57 130Q-43 190 -197 195" strokeWidth="9" opacity=".88" />
            <path d="M31 133Q-52 170 -130 172" strokeWidth="3" />
            <path d="M8 166l-53 18" strokeWidth="4" />
          </g>
          {impact ? (
            <PlaneLanding time={time} elapsed={elapsed} ending={ending} angle={angle} />
          ) : (
            <g
              transform={`translate(0 ${Math.sin(time * 3) * 3}) rotate(${Math.sin(time * 2) * 1.5} 166 111)`}
            >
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
        <path
          className="crash-cap-burst"
          stroke="#19152c"
          strokeWidth="4"
          fill="#90ffe5"
          d="M250 27l23 24 28-36 4 44 48-15-24 35 37 22-47 4 11 41-36-27-25 30-3-42-50 4 36-29-34-21 39 1Z"
        />
      )}
    </svg>
  );
}
type PanoramaProps = CrashStageProps & { world: "plane" | "dino" };

export function Panorama({ world, phase, hundredths, roundId }: PanoramaProps) {
  const plane = world === "plane";
  const ending = landingFor(roundId);
  const travel = phase === "waiting" ? 0 : flightProgress(hundredths);
  return (
    <div
      className={`crash-scene crash-scene-${world}`}
      data-phase={phase}
      data-pace={paceOf(hundredths)}
      data-ending={phase === "impact" ? (plane ? ending : "shower") : undefined}
      aria-hidden="true"
    >
      <Scenery plane={plane} />
      <div className="crash-sun" />
      <div className="crash-actor" style={{ "--travel": travel } as CSSProperties}>
        <Motion key={roundId} ending={ending} phase={phase} plane={plane} />
      </div>
    </div>
  );
}
