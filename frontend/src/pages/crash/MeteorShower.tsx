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
      <path d="M-14-19l5-7 9 1 1 7-11 5ZM11 13l6-3 5 6-7 7-7-2Z" fill="#321932" />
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
          <circle r="72" fill="#ff5324" opacity=".22" />
          <circle r="55" fill="#ffba28" opacity=".64" />
          <circle r="45" fill="#fff6ad" />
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
const shower = [
  [-147, 0.46, 0.36],
  [246, 0.58, 0.31],
  [16, 0.73, 0.52],
  [347, 0.85, 0.64],
  [94, 0.95, 0.3],
  [-71, 1.06, 0.5],
  [147, groundContact, 1.09],
  [57, 1.3, 0.59],
  [314, 1.44, 0.46],
] as const;
export function MeteorShower({ time, behind = false }: { time: number; behind?: boolean }) {
  return shower.map(([x, end, size]) => {
    const age = time - end;
    const distant = end < groundContact;
    if (distant !== behind || age < -0.56) return null;
    const flight: Flight = (t) => ({
      x: x - (t - end) * 430,
      y: 211 - size * 37 + (t - end) * 772,
    });
    return (
      <g key={x}>
        {age < 0 ? (
          <Comet at={time} flight={flight} size={size} />
        ) : (
          <>
            <g transform={`translate(${x} ${211 - size * 35}) scale(${size})`}>
              <Rock angle={298 * end} />
            </g>
            <Burst x={x} y={210} age={age} size={size} />
          </>
        )}
      </g>
    );
  });
}
