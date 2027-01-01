import { useId } from "react";
import { PlaneFigure } from "./PlaneFigure";
import { clamp, type Landing, out, smooth } from "./stageMotion";

type Pose = { x: number; y: number; size: number; tilt: number };
const drops = Array.from({ length: 18 }, (_, i) => i + 1);
const splash = 1.04;
const seaLevel = 202;
const deploy = 0.58;
const tension = 1.22;

export function LandingGear({ retraction }: { retraction: number }) {
  if (retraction >= 1) return null;
  return (
    <g
      className="landing-gear"
      transform={`rotate(-12 166 111) translate(0 ${-67 * retraction})`}
      fill="#191938"
      stroke="#191938"
    >
      <path d="M70 119L54 197M225 140L241 197" strokeWidth="10" />
      {[54, 241].map((x) => (
        <g key={x}>
          <circle cx={x} cy="197" r="16" />
          <circle cx={x} cy="197" r="7" fill="#fff4dc" />
        </g>
      ))}
    </g>
  );
}

function Brakes({ time }: { time: number }) {
  const skid = out((time - 0.28) / 0.64);
  return (
    <g className="runway-skid">
      <ellipse cx="157" cy="214" rx="137" ry="7" opacity={0.32 * skid} fill="#211937" />
      {[54, 241].map((x) => (
        <g key={x} transform={`translate(${x} 211)`}>
          <path d={`M0 0H${-137 * skid}`} stroke="#18162a" strokeWidth="5" strokeLinecap="round" />
          {drops.slice(0, 8).map((i) => {
            const t = time - 0.27 - i * 0.04;
            if (t < 0 || t > 0.62) return null;
            return (
              <g key={i} opacity={1 - t / 0.62}>
                <circle
                  cx={-t * (120 + i * 37)}
                  cy={-t * (64 + i * 3)}
                  r={5 + 32 * t}
                  fill="#eee7d7"
                />
                <path
                  d={`M${-t * 410} ${-Math.max(0, t * (140 + i * 27 - 510 * t))}l-21 -5`}
                  stroke="#ffcb35"
                  strokeWidth="5"
                />
              </g>
            );
          })}
        </g>
      ))}
    </g>
  );
}

// The camera tracks the fuselage. The wingtip skims the water before the hull settles.
function ditch(t: number): Pose {
  const approach = clamp(t / splash);
  const age = Math.max(0, t - splash);
  const bob = Math.sin(age * 10) * Math.exp(-age * 3.3);
  return {
    x: 166 + 23 * smooth(approach) + 13 * out(age / 0.9),
    y:
      111 -
      10 * Math.sin(Math.PI * approach) +
      60 * approach ** 2 +
      16 * bob +
      Math.sin(age * 4) * 3,
    size: 1,
    tilt:
      30 * smooth(approach / 0.68) -
      25 * smooth((approach - 0.65) / 0.35) -
      9 * bob +
      2 * Math.sin(age * 4),
  };
}

function pendulum(t: number) {
  const age = Math.max(0, t - tension);
  return Math.sin(age * 5.6) * Math.exp(-age * 1.65);
}
function glide(t: number): Pose {
  const opening = smooth((t - 0.9) / 0.43);
  const swing = pendulum(t);
  return {
    x: 166 + 21 * smooth(t / tension) - 32 * smooth((t - 0.91) / 1.15) - 22 * swing,
    y:
      111 +
      58 * smooth(t / tension) -
      24 * smooth((t - 1.12) / 0.35) +
      30 * smooth((t - 1.48) / 1.35) -
      5 * swing,
    size: 1 - 0.08 * smooth(t / 1.33),
    tilt: 35 * smooth(t / 0.85) - 22 * opening + 13 * swing,
  };
}

export function flightPose(ending: Landing, elapsed: number): Pose {
  if (ending === "runway") {
    const t = Math.max(0, elapsed - 0.46);
    const jolt = Math.sin(t * 19) * Math.exp(-t * 5);
    return {
      x: 166,
      y: 111 - 6 * Math.abs(jolt),
      tilt: 12 * smooth(elapsed / 0.42) + 5 * jolt,
      size: 1,
    };
  }
  return ending === "water" ? ditch(elapsed) : glide(elapsed);
}

// Transform attachment points with the fuselage so smoke and lines stay connected as it pitches.
function anchor(p: Pose, dx: number, dy: number) {
  const a = ((p.tilt - 12) * Math.PI) / 180;
  return {
    x: p.x + p.size * (dx * Math.cos(a) - dy * Math.sin(a)),
    y: p.y + p.size * (dx * Math.sin(a) + dy * Math.cos(a)),
  };
}

function Smoke({ time, pose, ending }: { time: number; pose: Pose; ending: Landing }) {
  const engine = anchor(pose, 120, -4);
  const stop = ending === "parachute" ? 0.68 : ending === "water" ? splash : 1.38;
  if (time > stop + 0.89) return null;
  return (
    <g className="engine-smoke">
      {drops.map((i) => {
        const age = (i - 1) * 0.049 + (time % 0.049);
        const emitted = time - age;
        if (emitted < 0 || emitted > stop) return null;
        const x = engine.x + 20 * Math.sin(age * 7) - age * (ending === "runway" ? 95 : 258);
        const y = engine.y - age * 220 + 8 * Math.sin(emitted * 34);
        return (
          <g
            key={i}
            opacity={clamp(1 - age / 0.86) * 0.88}
            transform={`translate(${x} ${y}) scale(${pose.size * (0.59 + age * 2.35)})`}
          >
            <circle r="24" fill="#38344f" />
            <circle r="18" cy="-9" cx="-7" fill="#65617a" />
            {age < 0.21 && <path d="M-31-7L-6-2L-17-18L24 1L-2 11Z" fill="#ffbb23" />}
          </g>
        );
      })}
    </g>
  );
}

function Sea({ age }: { age: number }) {
  if (age < 0) return null;
  const u = clamp(age / 0.77);
  return (
    <g transform={`translate(185 ${seaLevel})`}>
      <g transform={`scale(${1.14 * out(age * 5)} 1)`}>
        <ellipse rx={132 + 72 * u} ry="13" fill="#12678c" />
        <path
          d="M-207 8Q-149-12-92-3Q-63-20-32-7Q3-24 48-6Q81-17 103-8L198 7Q99 11-64 16Z"
          fill="#fff"
        />
        <path d="M-195 8Q-144-5-90 3Q-48-11-17 0Q34-14 91 0T204 7L113 22H-108Z" fill="#33d1e2" />
        <path
          d="M-160 10H-78M-53 7H-22M70 11H123M-70 17H49"
          stroke="#fff"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </g>
      {u < 1 &&
        [-1, 1].map((i) => (
          <g
            key={i}
            transform={`scale(${i} 1) translate(${64 + u * 89} 0) scale(${1 - u * 0.55} ${Math.sin(Math.PI * u) ** 0.8})`}
          >
            <path
              d="M-49 0Q-3-23 16-80T95-132Q47-109 59-85Q91-101 122-70Q56-74 85-40Q124-58 157-15Q100-41 78 4Z"
              fill="#87eafa"
              stroke="#fff"
              strokeWidth="7"
              strokeLinejoin="round"
            />
            <path d="M-41 3Q10-21 29-79Q13-17 70-48Q44-18 99-22L58 5Z" fill="white" />
          </g>
        ))}
      {drops.map((i) => {
        const v = age - (i % 4) * 0.027;
        const h = v * (184 + ((i * 73) % 350) - 571 * v);
        if (v <= 0 || h < 0) return null;
        return (
          <ellipse
            key={i}
            cx={(i % 2 ? 1 : -1) * (73 + ((i * 47) % 251) * v)}
            cy={-h}
            rx={3 + (i % 5)}
            ry={6 + (i % 7)}
            fill="white"
          />
        );
      })}
    </g>
  );
}

function Chute({ time, pose }: { time: number; pose: Pose }) {
  const u = out((time - deploy) / 0.62);
  if (!u) return null;
  const open = smooth((time - 0.82) / (tension - 0.82));
  const swing = pendulum(time);
  const width = 0.18 * u + 1.18 * open + 0.12 * swing;
  const height = u * (0.38 + 0.65 * open - 0.12 * swing);
  const x = pose.x - 96 * (1 - open) + 30 * swing;
  const y = pose.y - 39 - 100 * u - 26 * open + 7 * swing;
  return (
    <g className="rescue-chute" stroke="#1d2041" strokeWidth="4" strokeLinejoin="round">
      {[-1, -0.55, -0.18, 0.18, 0.55, 1].map((i) => {
        const hook = anchor(pose, i < 0 ? -66 : 60, -22);
        return <path key={i} d={`M${x + 116 * i * width} ${y}L${hook.x} ${hook.y}`} />;
      })}
      <g transform={`translate(${x} ${y}) scale(${width} ${height})`}>
        <path
          d="M-116 0C-116-107 116-107 116 0Q92-23 65 0Q34-22 0 0Q-32-22-65 0Q-93-23-116 0Z"
          fill="#ff4c37"
          strokeWidth="5"
        />
        <path
          d="M-65 0Q-65-70-7-80Q-29-49 0 0Q-32-22-65 0ZM65 0Q66-70 7-80Q29-49 0 0Q32-22 65 0Z"
          fill="#fff4d2"
        />
        <path d="M-35-14Q-39-49 0-81Q39-49 35-14Q0-30-35-14Z" fill="#ff5742" />
        <path
          d="M0-65L6-51L21-49L10-39L13-26L0-32L-13-26L-10-39L-21-49L-6-51Z"
          fill="#ffd332"
          strokeWidth="2.7"
        />
        <path
          d="M-96-32Q-83-52-67-57M70-56L83-46"
          fill="none"
          stroke="#ffb780"
          strokeWidth="6"
          strokeLinecap="round"
        />
      </g>
    </g>
  );
}
function Wake({ time }: { time: number }) {
  const skim = smooth((time - 0.65) / 0.2);
  if (!skim) return null;
  return (
    <g
      transform={`translate(128 ${seaLevel}) scale(${skim})`}
      opacity={1 - smooth((time - splash) / 0.47)}
    >
      <path d="M-167 5Q-119-1-79 0L-119-19Q-60-7-53-10L-65-28Q-19-4 18 1L-5 7Z" fill="#fff" />
      <path
        d="M-181 8H-59M-119 12H3"
        fill="none"
        stroke="#bcf9ff"
        strokeWidth="4"
        strokeLinecap="round"
      />
      {drops.slice(0, 9).map((i) => {
        const u = (time * 2 + i * 0.37) % 1;
        return (
          <circle
            key={i}
            cx={-23 - 123 * u}
            cy={-u * (1 - u) * (52 + 14 * i)}
            r={5 * (1 - u)}
            fill="white"
          />
        );
      })}
    </g>
  );
}
export function PlaneLanding({
  time,
  elapsed,
  ending,
  angle,
  pitch,
  airborne,
}: {
  time: number;
  elapsed: number;
  ending: Landing;
  angle: number;
  pitch: number;
  airborne: number;
}) {
  const base = flightPose(ending, elapsed);
  const waterline = useId();
  const runway = ending === "runway";
  const drift = 1 - smooth(elapsed / (runway ? 0.42 : 0.3));
  const pose = {
    ...base,
    y: base.y + airborne * Math.sin(time * 3) * 4 * drift,
    tilt: base.tilt + (pitch + airborne * Math.sin(time * 2) * 1.5) * drift,
  };
  return (
    <>
      {runway && <Brakes time={elapsed} />}
      {ending === "parachute" && <Chute time={elapsed} pose={pose} />}
      <clipPath id={waterline}>
        <rect
          x="-300"
          y="-400"
          width="1000"
          height={400 + seaLevel + 56 * (1 - smooth((elapsed - 0.42) / 0.36))}
        />
      </clipPath>
      <g clipPath={ending === "water" ? `url(#${waterline})` : undefined}>
        <g
          transform={`translate(${pose.x} ${pose.y}) rotate(${pose.tilt}) scale(${pose.size}) translate(-166 -111)`}
        >
          {runway && <LandingGear retraction={airborne * drift} />}
          <PlaneFigure angle={angle} fast={elapsed < 0.25} blur={1 - smooth(elapsed / 0.7)} />
          {elapsed < 0.24 && (
            <g
              className="crash-engine-flash"
              transform={`translate(279 89) scale(${0.8 + 0.45 * out(elapsed / 0.12)})`}
              opacity={1 - smooth((elapsed - 0.08) / 0.16)}
              strokeLinejoin="round"
            >
              <path
                d="M-64-13L-23-20L-32-69L4-34L39-66L32-19L72-5L36 11L48 53L9 30L-25 68L-22 21L-71 34L-39 3Z"
                fill="#ff652b"
                stroke="#311935"
                strokeWidth="5"
              />
              <path
                d="M-38-6L-11-10L-21-42L6-19L24-40L19-10L51-3L18 6L31 33L2 16L-13 43L-12 8L-40 20L-24 0Z"
                fill="#fff8c0"
                stroke="#ffcf28"
                strokeWidth="7"
              />
            </g>
          )}
        </g>
      </g>
      <Smoke time={elapsed} pose={pose} ending={ending} />
      {ending === "water" && (
        <>
          <Wake time={elapsed} />
          <Sea age={elapsed - splash} />
        </>
      )}
    </>
  );
}
