import { clamp, groundContact, out } from "./stageMotion";

type Point = { x: number; y: number };
type Flight = (t: number) => Point;
const sparks = Array.from({ length: 16 }, (_, i) => i + 1);
const colors = ["#8b2331", "#fa3b21", "#ff9725", "#ffdf37", "#fffbe0"];

function Rock({ angle }: { angle: number }) {
  return (
    <g transform={`rotate(${angle})`} strokeLinejoin="round">
      <path
        d="M-36-5L-20-32L5-36L28-24L37 3L22 30L-8 36L-29 20Z"
        fill="#502744"
        stroke="#23162f"
        strokeWidth="5"
      />
      <path d="M-33-6L-19-30L5-33L26-22L32-3L4-18L-13-11L-27 12Z" fill="#b54839" />
      <path
        d="M-29 12L-12 6L-5-10L11-17L13-31M-12 6L-4 17L-8 31M-5-10L-17-18M30 8L19 3L10 9"
        stroke="#ff9237"
        strokeWidth="4"
        fill="none"
      />
      <ellipse
        cx="-14"
        cy="-18"
        rx="9"
        ry="6"
        transform="rotate(-28 -14 -18)"
        fill="#57203a"
        stroke="#f77736"
        strokeWidth="1.5"
      />
      <ellipse cx="-16" cy="-19" rx="6" ry="3.5" fill="#321932" />
      <ellipse cx="14" cy="14" rx="10" ry="8" fill="#351935" stroke="#873042" strokeWidth="2" />
      <path d="M5 15Q12 2 23 11Q10 10 5 15M-18 15L-10 13L-8 18L-16 21Z" fill="#201735" />
      <path d="M-29 -12L-18 -29L5 -34" fill="none" stroke="#ffdc67" strokeWidth="3" />
    </g>
  );
}

// Sample the previous positions so the taper follows the bend of the flight path.
function Comet({ at, flight, size }: { at: number; flight: Flight; size: number }) {
  const { x, y } = flight(at);
  const tail = Array.from({ length: 14 }, (_, i) => {
    const u = i / 13;
    const t = at - u * 0.29;
    const p = flight(t),
      prev = flight(t - 0.005);
    const a = Math.atan2(p.y - prev.y, p.x - prev.x);
    const w = 50 * size * (1 - u) * (1 + u * 0.32 * Math.sin(at * 52 - i * 2.1));
    return { ...p, dx: Math.sin(a) * w, dy: -Math.cos(a) * w };
  });
  return (
    <>
      <g>
        {colors.map((color, i) => {
          const width = [1, 0.94, 0.82, 0.67, 0.5][i] ?? 1;
          const strip = tail.slice(0, 14 - i);
          function side(sign: number) {
            return strip.map((p) => `${p.x + p.dx * width * sign},${p.y + p.dy * width * sign}`);
          }
          return (
            <polygon
              key={color}
              fill={color}
              points={[...side(1), ...side(-1).reverse()].join(" ")}
            />
          );
        })}
        {sparks.slice(0, 10).map((i) => {
          const u = (at * 2.6 + i * 0.371) % 1;
          const p = flight(at - 0.34 * u);
          const q = flight(at - (0.34 * u + 0.028));
          const offset = (i % 2 ? 1 : -1) * size * (38 + i * 2);
          return (
            <path
              key={i}
              d={`M${p.x + offset} ${p.y}L${q.x + offset} ${q.y}`}
              stroke={i % 3 ? "#ffea74" : "#ff581c"}
              strokeWidth={size * 5 * (1 - u)}
              strokeLinecap="round"
            />
          );
        })}
      </g>
      <g transform={`translate(${x} ${y}) scale(${size})`}>
        <g>
          <circle r="52" fill="#ff5324" opacity=".34" />
          <circle r="45" fill="#ffba28" opacity=".85" />
          <circle r="41" fill="#fff6ad" />
        </g>
        <Rock angle={at * 298} />
      </g>
    </>
  );
}

function Burst({ x, y, age, size = 1 }: { x: number; y: number; age: number; size?: number }) {
  if (age < 0 || age > 1.25) return null;
  const t = clamp(age / 0.34);
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      {t < 1 && (
        <g transform={`scale(${0.25 + out(t) * 1.05})`} opacity={1 - t * t}>
          <ellipse rx="205" ry="22" stroke="#fffce8" fill="none" strokeWidth={10 * (1 - t)} />
          <path
            d="M-139 0L-69-23L-118-88L-40-54L-53-148L-7-71L47-162L37-59L117-101L74-35L160-49L101 1Z"
            fill="#ff6926"
            stroke="#7f2634"
            strokeWidth="3"
          />
          <path
            d="M-110 0L-50-17L-84-61L-26-37L-35-104L-8-45L34-110L25-38L75-67L47-21L116-33L60 2Z"
            fill="#ffdb3a"
          />
          <path d="M-74 0L-21-12L-41-45L-3-21L24-69L15-21L56-31L33 0Z" fill="#fffde7" />
        </g>
      )}
      {sparks.map((i) => {
        const u = age - (i % 4) * 0.018;
        const vx = (i % 2 ? 1 : -1) * (32 + ((i * 43) % 210)),
          vy = 155 + ((i * 71) % 320);
        const h = u * (vy - 475 * u);
        if (u < 0 || h < 0) return null;
        return (
          <g
            key={i}
            transform={`translate(${u * vx} ${-h}) rotate(${u * vx * 4}) scale(${0.5 + (i % 4) * 0.23})`}
          >
            <path
              d="M-6-4L-1-9L8-3L5 6L-5 4Z"
              stroke="#401c34"
              strokeWidth="2"
              fill={i % 3 ? "#983e3a" : "#ffde50"}
            />
            <path d="M-5-3L-1-8L6-3Z" fill="#ffad37" />
          </g>
        );
      })}
      {[-3, -2, -1, 1, 2, 3].map((i) => {
        const u = clamp((age - 0.025 * Math.abs(i)) / 0.97);
        return (
          <g
            key={i}
            opacity={1 - u * u}
            transform={`translate(${i * (14 + 56 * out(u))} ${-u * (23 + Math.abs(i) * 12)}) scale(${Math.sin(Math.PI * u) ** 0.6})`}
          >
            <circle r="34" fill="#ed9351" />
            <circle r="28" cy="-10" fill="#ffdda2" />
            <circle cx="25" cy="1" r="17" fill="#ffe6a9" />
          </g>
        );
      })}
    </g>
  );
}
function Dazed({ age }: { age: number }) {
  const turn = Math.min(1.9, age) * 6;
  return (
    <g transform="translate(258 93)" opacity={out(age / 0.18)}>
      <ellipse rx="57" ry="10" stroke="#fff6a0" strokeWidth="3" fill="none" />
      {[0, 2.094, 4.189].map((offset) => {
        const a = turn + offset;
        return (
          <path
            key={offset}
            transform={`translate(${57 * Math.cos(a)} ${10 * Math.sin(a)}) rotate(${a * 44}) scale(${1 + Math.sin(a) * 0.15})`}
            fill="#ffda36"
            stroke="#271735"
            strokeWidth="3"
            strokeLinejoin="round"
            d="M0-17L5-6L18-5L9 4L11 16L0 10L-12 16L-9 4L-18-5L-5-6Z"
          />
        );
      })}
    </g>
  );
}

const size = 2.63;
const target = 105;
const flight: Flight = (t) => {
  const age = t - groundContact;
  return {
    x: target + 81 * age - 850 * age ** 2,
    y: 211 - size * 35 + age * 733,
  };
};

export function MeteorShower({ time, behind = false }: { time: number; behind?: boolean }) {
  const age = time - groundContact;
  if (behind) return <Burst x={target} y={210} age={age} size={1.75} />;
  if (age < 0) return <Comet at={time} flight={flight} size={size} />;
  const recoil = Math.sin(age * 23) * Math.exp(-age * 7);
  return (
    <>
      <ellipse cx={target} cy="211" rx="112" ry="10" fill="#3c1e32" opacity=".6" />
      <g transform={`translate(${target} ${211 - size * 35 - 9 * recoil}) scale(${size})`}>
        <Rock angle={298 * groundContact + 5 * recoil} />
      </g>
      <Burst x={target} y={210} age={age} size={0.92} />
      <Dazed age={age} />
    </>
  );
}
