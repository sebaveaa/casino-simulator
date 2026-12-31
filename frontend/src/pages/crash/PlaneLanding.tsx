import { useId } from "react";
import { PlaneFigure } from "./PlaneFigure";
import { clamp, type Landing, out, smooth } from "./stageMotion";

type Pose = { x: number; y: number; size: number; tilt: number };
const drops = Array.from({ length: 18 }, (_, i) => i + 1);
const splash = 1.04;
const seaLevel = 202;
const tension = 0.89;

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
  return Math.sin(age * 4.7) * Math.exp(-age * 1.3);
}
function glide(t: number): Pose {
  const opening = smooth((t - 0.38) / 0.51);
  const swing = pendulum(t);
  return {
    x: 166 + 32 * smooth(t / tension) - 35 * smooth((t - 0.61) / 1.15) - 19 * swing,
    y:
      111 +
      54 * smooth(t / 0.85) -
      21 * smooth((t - 0.78) / 0.33) +
      14 * smooth((t - 1.15) / 1.55) -
      5 * swing,
    size: 1 - 0.14 * smooth(t / 1.23),
    tilt: 29 * smooth(t / 0.62) - 22 * opening + 9 * swing,
  };
}

export function flightPose(ending: Landing, elapsed: number): Pose {
  return ending === "water" ? ditch(elapsed) : glide(elapsed);
}

function Smoke({ time }: { time: number }) {
  return drops.map((i) => {
    const age = i * 0.046 + (time % 0.046);
    const emitted = time - age;
    if (emitted < 0 || emitted > splash) return null;
    const p = ditch(emitted);
    const a = ((p.tilt - 12) * Math.PI) / 180;
    const x = p.x + p.size * 95 * Math.cos(a) - age * 280;
    const y = p.y + p.size * 95 * Math.sin(a) - age * 58 + 9 * Math.sin(emitted * 30);
    return (
      <g
        key={i}
        opacity={clamp(1 - age / 0.86) * 0.88}
        transform={`translate(${x} ${y}) scale(${p.size * (0.52 + age * 1.6)})`}
      >
        <circle r="24" fill="#38344f" />
        <circle r="18" cy="-9" cx="-7" fill="#65617a" />
        {age < 0.21 && <path d="M-31-7L-6-2L-17-18L24 1L-2 11Z" fill="#ffbb23" />}
      </g>
    );
  });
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
  const u = out((time - 0.18) / 0.65);
  if (!u) return null;
  const open = smooth((time - 0.38) / 0.51);
  const width = 0.2 * u + 0.935 * open + 0.06 * pendulum(time);
  const height = u * (0.23 + 0.55 * open + 0.06 * pendulum(time));
  const x = pose.x - 127 + 86 * smooth((time - 0.38) / 1.02) + 22 * pendulum(time);
  const y = pose.y - 33 - 69 * u + 4 * pendulum(time);
  return (
    <g stroke="#1d2041" strokeWidth="3.5" strokeLinejoin="round">
      {[-1, -0.55, 0, 0.55, 1].map((i) => (
        <path
          key={i}
          d={`M${x + 116 * i * width} ${y}L${pose.x + i * 34 * pose.size} ${pose.y - 14}`}
        />
      ))}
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
}: {
  time: number;
  elapsed: number;
  ending: Landing;
  angle: number;
  pitch: number;
}) {
  const pose = flightPose(ending, elapsed);
  const waterline = useId();
  const drift = smooth(elapsed / 0.3);
  return (
    <>
      {ending === "parachute" ? <Chute time={elapsed} pose={pose} /> : <Smoke time={elapsed} />}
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
          transform={`translate(${pose.x} ${pose.y + Math.sin(time * 3) * 4 * (1 - drift)}) rotate(${pose.tilt + (pitch + Math.sin(time * 2) * 1.5) * (1 - drift)}) scale(${pose.size}) translate(-166 -111)`}
        >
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
      {ending === "water" && (
        <>
          <Wake time={elapsed} />
          <Sea age={elapsed - splash} />
        </>
      )}
    </>
  );
}
