import { CHICKEN_ROAD_MULTIPLIERS } from "@casino/shared";
import { formatMultiplier } from "../chicken-road/format";
import { skyline } from "./caracas";
import { dust, hen } from "./hen";
import {
  at,
  box,
  c,
  clamp,
  cloud,
  confetti,
  group,
  K,
  line,
  M,
  oval,
  P,
  path,
  R,
  sin,
  smooth,
  star,
  type,
  W,
  wash,
  Y,
} from "./ink";
import { reaction } from "./reactions";
import { impactVehicle, vehicle } from "./traffic";

const mult = CHICKEN_ROAD_MULTIPLIERS.map(formatMultiplier);
// Integrate tangent angles along each arm. The travelling bend reaches
// the tip last, and the suckers stay attached to the same skin points.
function arm(t: number, side: number) {
  const phase = t * 2.24 + side * 1.38;
  const points: { x: number; y: number; radius: number; angle: number; nx: number; ny: number }[] =
    [];
  let x = 37,
    y = 9;
  for (let j = 0; j <= 48; j++) {
    const u = j / 48;
    const angle =
      0.2 -
      1.66 * smooth(u / 0.48) +
      3.92 * smooth((u - 0.52) / 0.54) +
      0.31 * sin(phase - u * 5.7) +
      0.31 * u * sin(t * 3.12 - 7.8 * u + side) +
      0.55 * smooth((u - 0.69) / 0.31) * sin(phase - 6);
    const dx = Math.cos(angle),
      dy = sin(angle);
    const radius = 17 - 11 * u;
    points.push({ x, y, radius, angle, nx: -dy, ny: dx });
    x += dx * 4.6;
    y += dy * 4.6;
  }
  group(0, 0, 1, 0, () => {
    c.scale(side, 1);
    const edge = (p: (typeof points)[number], k: number) =>
      [p.x + p.nx * p.radius * k, p.y + p.ny * p.radius * k].join(" ");
    const tip = at(points, points.length - 1);
    const shape = `${points.map((p) => edge(p, -1)).join("L")}Q${tip.x + tip.ny * 12} ${tip.y - tip.nx * 12} ${points
      .slice()
      .reverse()
      .map((p) => edge(p, 1))
      .join("L")}`;
    path(`M${shape}Z`, "#fa4574", K, 4);
    line(
      `M${points
        .slice(6, 36)
        .map((p) => edge(p, -0.59))
        .join("L")}`,
      "#ff9da9",
      3,
    );
    for (let j = 7; j < 46; j += 5) {
      const p = at(points, j);
      oval(
        p.x + p.nx * p.radius * 0.53,
        p.y + p.ny * p.radius * 0.53,
        p.radius * 0.41,
        p.radius * 0.3,
        "#ffd4bc",
        K,
        1.9,
        p.angle,
      );
    }
  });
}
export function octopus(t: number) {
  arm(t, -1);
  arm(t, 1);
  oval(0, -32, 74, 65, "#fa4574", K);
  oval(-28, -71, 19, 8, "#ff9da9", null, 0, -0.43);
  for (const i of [-1, 1]) {
    oval(30 * i, -30, 20, 23, W, K);
    oval(26 * i, -26, 8, 12);
    line(`M${i * 48} -54l${-i * 33} 15`, K, 7);
  }
  oval(0, -7, 18, 16, P, K);
  oval(0, -7, 9, 8);
  path("M-76 -68Q-9 -85 70 -62L74 -48Q11 -64 -73 -51Z", W);
  oval(0, -66, 11, 11, R);
}
function sushi(t: number) {
  box(0, 0, 1200, 300, "#312163");
  oval(600, 103, 172, 172, "#ffb741");
  for (let i = 0; i < 24; i++) star(i * 49, 27 + sin(i * 3) * 25, 5, W, 4, 0.24, null);
  for (let i = 0; i < 10; i++) cloud(128 * i, 156 + sin(i + t) * 19, 0.98, "#8052c6");
  group(600, 146, 1.27, 0, () => octopus(t));
  for (const i of [0, 1, 2, 3, 8, 9, 10, 11])
    group(25 + 104 * i, 57 + (i % 2) * 36, 1, 0.07 * sin(i + t * 3), () => {
      line("M0 0V-170", K, 5);
      box(-20, -53, 40, 106, K, 4);
      box(-31, -45, 62, 90, i % 2 ? R : Y, 23, K, 4);
      for (let j = 0; j < 6; j++) box(-29, -30 + 12 * j, 58, 3, "#48163955");
      star(0, 0, 18, W, 5, 0.52);
    });
}
export const laneX = (i: number) => 86 + 147 * i;
function field(v: number, t: number) {
  const night = v === 2;
  if (night) sushi(t);
  else skyline(t);
  c.save();

  box(-500, 178, 2300, 640, night ? "#8d325d" : v ? "#f7d6a5" : "#edb694", 0, K, 5);
  for (let i = 0; i < 10; i++) line(`M-220 ${199 + i * 57}h1800`, "#321c383d", 3);
  box(156, 192, 887, 550, night ? "#211835" : v ? "#606480" : "#55536a", 0, K, 6);
  for (let i = 0; i < 6; i++) {
    const x = laneX(i + 1);
    box(x - 72, 196, 144, 545, i % 2 ? "#140d2a18" : "#ffffff07");
    if (night) {
      box(x - 67, 201, 134, 542, "#452451", 9, P, 3);
      for (let j = 0; j < 17; j++)
        box(x - 63, 210 + ((j * 31 + t * 138) % 527), 126, 6, "#663869", 3);
    } else {
      for (let j = 0; j < 26; j++)
        box(x - 64 + ((53 * j) % 115), 249 + ((67 * j) % 308), 4 + (j % 8), 3, "#27253e55", 2);
      if (i > 0) for (let j = 0; j < 10; j++) box(x - 76, 208 + j * 55, 6, 31, "#fff4d2", 2);
    }
  }
  if (!night)
    for (let i = 0; i < 24; i++)
      box(166 + i * 36, 331, 24, 79, night ? "#ffb58277" : "#fff4e687", 3);
  if (!night)
    for (const side of [144, 1043])
      for (let j = 0; j < 12; j++) box(side, 193 + j * 44, 13, 44, j % 2 ? W : R, 0, K, 2);
  for (let i = 0; i < 2; i++) {
    const x = 86 + i * 1029;
    if (night) {
      oval(x, 493, 61, 36, "#241534", K);
      oval(x, 485, 59, 34, W, K);
      oval(x, 485, 45, 24, "#753443", K, 2);
      for (let j = 0; j < 2; j++) line(`M${x - 47 + j * 19} 532l72 -100`, Y, 6);
      continue;
    }
    if (i)
      for (let j = 0; j < 4; j++)
        for (let k = 0; k < 2; k++) box(x - 38 + j * 19, 264 + k * 19, 19, 19, (j + k) % 2 ? K : W);

    oval(x, 490, 34, 25, "#514760", K);
    oval(x, 488, 27, 19, "#8a7791", K, 3);
    for (let j = -1; j < 2; j++) line(`M${x + j * 10} 478v19`, K, 4);
  }
  c.restore();
  if (night) {
    for (let i = 0; i < 2; i++)
      group(i * 1200, 580, 1, 0, () => {
        c.scale(i ? -1 : 1, 1);
        const d = `M-12 12Q139 -76 27 -167T57 ${-319 + sin(t * 4 + i) * 14}`;
        line(d, K, 47);
        line(d, "#fa4574", 38);
        for (let j = 0; j < 5; j++) oval(32 + 23 * sin(j * 0.9), -33 - j * 30, 7, 8, P, K, 2);
      });
  }
}
export interface Crossing {
  step: number;
  hit: number;
  cash: boolean;
  completed: boolean;
  elapsed: number;
  world: number;
  entries: number[];
  take: number;
}
export function street(
  v: number,
  mobile: boolean,
  { step, hit, cash, completed, elapsed: f, world, entries, take }: Crossing,
) {
  const jump = step ? clamp((f - 0.17) / 0.48) : 1,
    age = hit ? f - 0.61 : -9;
  const win = (cash || completed) && f > 0.65;
  const finish = win && !cash ? smooth((f - 0.72) / 0.54) : 0;
  const pos = Math.max(0, step - 1 + smooth(jump)) + finish;
  const [x, y] = [laneX(pos), 385];
  c.save();
  const offset = mobile ? clamp((x - 304) / 592) * 592 : 0;
  c.translate(-offset, 0);
  if (age > 0 && age < 0.28) c.translate(sin(age * 71) * 6 * (1 - age / 0.28), 0);
  field(v, world);
  c.save();

  c.beginPath();
  c.rect(150, 191, 900, 550);
  c.clip();
  const cars = [];
  const impact = impactVehicle(v, take);
  const speedAtImpact = v === 2 ? 375 : at([341, 410, 360, 455, 349, 435, 355], impact.id);
  const drawImpact = () =>
    group(laneX(hit), 378 + age * speedAtImpact, 1.05, 0, () =>
      vehicle(impact.id, v, world, impact.color),
    );
  for (let i = 1; i <= 6; i++) {
    const speed = at([0, 212, 264, 193, 309, 205, 301], i);
    // A decision reserves one lane. Other traffic keeps its own clock, including
    // lanes that reopen behind the hen. Only the server can trigger a collision.
    const entered = entries[i] ?? 0;
    const departure = entries[i + 1] ?? 0;
    const active = i === step;
    const cleared = i < step;
    const travel = cleared
      ? Math.max(0, world - departure - 0.38) * speed
      : (active ? entered : world) * speed + at([0, 82, 260, 156, 201, 333, 20], i);
    const spacing = 486;
    const cycle = Math.floor(travel / spacing);
    const phase = travel % spacing;
    for (let j = -1; j <= 1; j++) {
      const base = 174 + phase + spacing * j;
      if (active && (base < 188 || (i === hit && base < 294))) continue;
      const exit = active ? Math.max(speed, (565 - base) / 0.36) : 0;
      const yy = base + exit * (active ? world - entered : 0);
      if (cleared && j > cycle) continue;
      if (yy < 186 || yy > 842) continue;
      const [ax, ay] = [laneX(i), yy];
      const seq = (cycle - j + 4) % 4;
      const id =
        v === 2
          ? (i + seq + 4) % 5
          : i === 4
            ? 3
            : seq === 0
              ? i - 1
              : at([1, 3, 6, 2, 4, 5, 0, 3], (i + seq) % 8);
      cars.push({ ax, ay, id, alpha: 1 });
    }
  }
  cars.sort((a, b) => a.ay - b.ay);
  for (const { ax, ay, id, alpha } of cars)
    wash(alpha, () => group(ax, ay, 1.05, 0, () => vehicle(id, v, world)));
  if (hit && step === hit && age < 0) drawImpact();
  c.restore();
  for (let i = 0; i <= 7; i++) {
    const [ax, ay] = [laneX(i), 213];
    const passed = i < step || (i === step && jump === 1 && i !== hit);
    group(ax, ay, 1, 0, () => {
      box(-57, -17, 118, 42, K, 12);
      box(-59, -21, 116, 40, !i || i === 7 ? Y : passed ? M : nightColor(v), 10, K, 4);
      type(i === 0 ? "SALIDA" : i === 7 ? "META" : `${mult[i - 1]}`, 0, 0, 23, K);
    });
  }
  const arc = sin(jump * Math.PI) + sin(finish * Math.PI);
  const dip = step
    ? smooth(f / 0.14) - smooth((f - 0.14) / 0.12) + sin(clamp((f - 0.64) / 0.23) * Math.PI) * 0.73
    : 0;
  const cheer = win ? Math.max(0, sin((f - 0.65) * 10)) * 16 : 0;
  oval(x, y, 50 - arc * 14, 11 - arc * 3, "#16132b77");
  group(x, y, 1, 0, () => {
    if (age < 0)
      group(0, -arc * 48 - cheer, 1.18, 0, () => hen(v, world, arc, dip, age > -0.23, win));
    else {
      if (age > 0.46) group(0, 0, 1.16, 0, () => reaction(age, v));
      dust(age);
    }
  });
  if (age >= 0 && age < 1.3) drawImpact();
  if (win) confetti(f, 1200, 580);
  c.restore();
  return offset;
}
function nightColor(v: number) {
  return v === 2 ? P : W;
}
