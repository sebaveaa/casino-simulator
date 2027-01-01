import { CHICKEN_ROAD_MULTIPLIERS, LANE_COUNT } from "@casino/shared";
import { type CSSProperties, useEffect, useRef } from "react";
import { BurstArt, CarArt, CheckArt, ChickenArt, FeatherArt, FlagArt, SparkleArt } from "./art";
import { formatMultiplier } from "./format";
import type { ChickenRoadView } from "./useChickenRoad";

/** Where the chicken stands: 0 is the start, 1–6 a lane, 7 the finish. */
export function chickenPosition(view: ChickenRoadView): number {
  if (view.kind === "bet") return 0;
  const { game } = view;
  if (game.status === "lost") return game.hitLane;
  if (game.status === "completed") return LANE_COUNT + 1;
  return game.lanesCrossed;
}

type LaneState = "crossed" | "next" | "ahead";

function laneState(view: ChickenRoadView, lane: number): LaneState {
  if (view.kind === "bet") return lane === 1 ? "next" : "ahead";
  const crossed = view.game.lanesCrossed;
  if (lane <= crossed) return "crossed";
  return view.kind === "playing" && lane === crossed + 1 ? "next" : "ahead";
}

// Cars sit at different heights and cycle tomato, chalk and sun (the token values, as in the SVG).
const CAR_TOPS = [36, 214, 82, 246, 54, 190];
const CAR_COLORS = ["#ff5a36", "#fff", "#ffc933"];
// With motion, each car drives its lane on its own loop (odd lanes down, even lanes up); its
// parked height becomes the point where the loop starts. Only scenery: it never decides a step.
const CAR_SECONDS = [3.2, 2.6, 3.8, 2.9, 3.4, 2.4];
/** The drive runs from 64px above the road to 380px down, as `cr-drive` in the CSS. */
const DRIVE_FROM = -64;
const DRIVE_LENGTH = 444;

function trafficStyle(index: number): CSSProperties {
  const top = CAR_TOPS[index] ?? 0;
  const seconds = CAR_SECONDS[index] ?? 3;
  const delay = -((top - DRIVE_FROM) / DRIVE_LENGTH) * seconds;
  return {
    "--car-top": `${top}px`,
    "--car-time": `${seconds}s`,
    "--car-delay": `${delay.toFixed(2)}s`,
  } as CSSProperties;
}

/** Feathers knocked loose by the hit: where each one flies to, and its spin. */
const FEATHERS = [
  { x: "-46px", y: "-58px", r: "-80deg" },
  { x: "40px", y: "-64px", r: "70deg" },
  { x: "-30px", y: "-18px", r: "-150deg" },
  { x: "52px", y: "-22px", r: "130deg" },
];

/** Sparkles around the chicken after a win, relative to its center. */
const SPARKLES = [
  { x: "-44px", y: "-34px", size: "22px" },
  { x: "30px", y: "-46px", size: "16px" },
  { x: "38px", y: "10px", size: "20px" },
];

/**
 * Horizontal center of a position, over the grid `start repeat(6, 1fr) finish`, whose sidewalk and
 * finish widths are the CSS variables `--cr-start-w` and `--cr-finish-w` (narrower on a phone).
 * Inside `translateX`, percentages are of the full-width mover, so they match the grid's width.
 */
export function chickenX(position: number): string {
  if (position === 0) return "calc(var(--cr-start-w) / 2)";
  if (position === LANE_COUNT + 1) return "calc(100% - var(--cr-finish-w) / 2)";
  return `calc(var(--cr-start-w) + ${position - 0.5} * (100% - var(--cr-start-w) - var(--cr-finish-w)) / ${LANE_COUNT})`;
}

/**
 * The road: sidewalk, six lanes with their multipliers and traffic, the crosswalk the chicken uses,
 * and the finish. It only draws the state the server returned. The chicken jumps with a transform;
 * on a hit the car drops onto it and the road shakes, and a win makes it cheer.
 */
export function Road({
  view,
  onStep,
  disabled = false,
}: {
  view: ChickenRoadView;
  onStep?: () => void;
  disabled?: boolean;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const position = chickenPosition(view);
  const hitLane = view.kind === "over" && view.game.status === "lost" ? view.game.hitLane : null;
  const won = view.kind === "over" && view.game.status !== "lost";
  const moverStyle: CSSProperties = { transform: `translateX(${chickenX(position)})` };

  // Smoothly keep the chicken centered inside horizontally scrollable mobile viewports.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || typeof el.scrollTo !== "function") return;
    const target = Math.max(0, (position / (LANE_COUNT + 1)) * (el.scrollWidth - el.clientWidth));
    el.scrollTo({ left: target, behavior: "smooth" });
  }, [position]);

  let cardClass = "cr-road-card";
  if (hitLane !== null) cardClass += " is-hit";
  if (won) cardClass += " is-won";
  let chickenClass = "cr-chicken";
  if (hitLane !== null) chickenClass += " is-hit";
  if (won) chickenClass += " is-won";

  return (
    <div className={cardClass}>
      <div className="cr-road-scroll" ref={scrollRef}>
        <div className="cr-road">
          <div className="cr-start">
            <span className="cr-road-label">Salida</span>
          </div>
          {CHICKEN_ROAD_MULTIPLIERS.map((multiplier, index) => {
            const lane = index + 1;
            const state = laneState(view, lane);
            const color = CAR_COLORS[index % 3] ?? "#fff";
            return (
              <div key={lane} className={`cr-lane is-${state}`} data-lane={lane} data-state={state}>
                <span className={`cr-mult is-${state}`}>{formatMultiplier(multiplier)}</span>
                {lane === hitLane ? (
                  // The car that hit the chicken drops onto it, with the ¡PAF! sticker.
                  <span className="cr-hit" data-testid="cr-hit">
                    <BurstArt className="cr-paf-burst" />
                    <span className="cr-car-slot cr-hit-car">
                      <CarArt className="cr-car-art" color={color} />
                    </span>
                    <span className="cr-paf" aria-hidden="true">
                      ¡PAF!
                    </span>
                  </span>
                ) : (
                  // Lanes not crossed yet have traffic.
                  state !== "crossed" && (
                    <span
                      className={
                        lane % 2 === 0 ? "cr-car-slot cr-traffic is-up" : "cr-car-slot cr-traffic"
                      }
                      style={trafficStyle(index)}
                    >
                      <CarArt className="cr-car-art" color={color} />
                    </span>
                  )
                )}
                {state === "crossed" && (
                  <span className="cr-check" role="img" aria-label="Carril cruzado">
                    <CheckArt />
                  </span>
                )}
                {state === "next" && view.kind === "playing" && onStep && (
                  <button
                    type="button"
                    className="cr-lane-step-btn"
                    aria-label={`Cruzar al carril ${lane}`}
                    disabled={disabled}
                    onClick={onStep}
                  />
                )}
              </div>
            );
          })}
          <div className="cr-finish">
            <span className="cr-road-label cr-finish-label">Meta</span>
            <span className="cr-finish-flag" aria-hidden="true">
              <FlagArt className="cr-flag-art" />
            </span>
          </div>

          <div className="cr-chicken-track" aria-hidden="true">
            <div className="cr-chicken-mover" style={moverStyle} data-pos={position}>
              {/* A new key per position replays the hop each time the chicken moves. */}
              <div key={position} className="cr-chicken-spot">
                <span className="cr-chicken-shadow" />
                <div className={chickenClass}>
                  <ChickenArt className="cr-chicken-art" />
                </div>
                {hitLane !== null &&
                  FEATHERS.map((feather) => (
                    <span
                      key={feather.r}
                      className="cr-feather"
                      style={
                        {
                          "--fx": feather.x,
                          "--fy": feather.y,
                          "--fr": feather.r,
                        } as CSSProperties
                      }
                    >
                      <FeatherArt className="cr-feather-art" />
                    </span>
                  ))}
                {won &&
                  SPARKLES.map((sparkle, index) => (
                    <span
                      key={sparkle.x}
                      className="cr-sparkle"
                      style={
                        {
                          "--sx": sparkle.x,
                          "--sy": sparkle.y,
                          "--size": sparkle.size,
                          animationDelay: `${index * 120}ms`,
                        } as CSSProperties
                      }
                    >
                      <SparkleArt className="cr-sparkle-art" />
                    </span>
                  ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
