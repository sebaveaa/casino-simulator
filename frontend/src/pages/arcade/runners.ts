import { animals } from "../races/animals";
import {
  at,
  B,
  box,
  clamp,
  cos,
  group,
  K,
  line,
  M,
  oval,
  P,
  path,
  R,
  sin,
  T,
  type,
  W,
  wash,
  Y,
} from "./ink";
export const names = animals.map((a) => a.name);
export const colors = ["#76ea65", W, "#ff7037", "#ae613f", "#ffb521"];
export const teams = [Y, P, B, M, "#cf94ff"];
const shade = ["#259864", "#b299ca", "#a8263f", "#642c43", "#c66028"];
export const strides = [97, 212, 168, 218, 236];
export const nose = [79, 68, 89, 97, 85];
function limb(
  i: number,
  far: boolean,
  front: boolean,
  x: number,
  y: number,
  phase: number,
  run: boolean,
  lift: number,
  boost: number,
) {
  const hoof = i === 3,
    short = i === 0,
    bun = i === 1;
  const off = front ? (short ? 0.5 : bun ? 0.41 : 0.5) : 0;
  const t = (phase + off + (far ? (bun ? 0.045 : short ? 0.5 : 0.13) : 0)) % 1;
  const stance = at([0.42, 0.18, 0.24, 0.235, 0.19], i);
  const u = clamp((t - stance) / (1 - stance)),
    s = sin(Math.PI * u);
  // Match the ground velocity at both ends of the recovery arc.
  const push =
    t < stance
      ? stance * 0.5 - t
      : stance * (u * u * (3 - 2 * u) - 0.5) - (1 - stance) * u * (1 - u) * (1 - 2 * u);
  const footX =
    x +
    (run
      ? at(strides, i) * push + (front ? -1 : 1) * s * s * (short ? 4 : 10 + boost * 4)
      : far
        ? 9
        : -5);
  const footY = -6 - lift - (run ? s * (short ? 10 : hoof ? 29 + boost * 3 : 19) : 0);
  const bend = (front ? -1 : 1) * (short ? 5 : bun ? 13 : 8 + s * (run ? 8 : 0));
  const kneeX = x * 0.54 + footX * 0.46 + bend;
  const kneeY = y * 0.54 + footY * 0.46 - 3;
  const ankleX = kneeX * 0.42 + footX * 0.58 - bend * 0.85,
    ankleY = kneeY * 0.42 + footY * 0.58;
  const color = far ? shade[i] : colors[i];
  const upper = `M${x} ${y}L${kneeX} ${kneeY}`;
  const lower = `M${kneeX} ${kneeY}L${ankleX} ${ankleY}L${footX} ${footY}`;
  for (const z of [4.8, 0]) {
    line(lower, z ? K : color, (hoof ? 7 : 9) + z);
    line(upper, z ? K : color, (front ? 11 : bun ? 21 : 16) + z);
  }
  if (hoof) line(`M${ankleX} ${ankleY}L${footX} ${footY}`, far ? "#ae99aa" : W, 6);
  group(footX, footY, 1, run ? s * (front ? 1 : -0.75) : 0, () => {
    if (hoof) path("M-5 -4H4L10 5H-5Z", K, K, 2);
    else oval(3, 0, bun ? 13 : 8, 5.6, far ? shade[i] : i === 2 ? K : W, K, 2.8);
  });
}
function expression(i: number, t: number, win: boolean, boost: number) {
  const grit = boost > 0.37;
  if (win || (!grit && t % 3.5 > 3.39)) line("M-6 0Q2 -12 10 0", K, 4);
  else {
    const squint = boost * at([2, 3, 5, 3, 4], i);
    oval(4, -3 + squint, 10, 11 - squint, W, K, 2.6);
    oval(8, -3 + squint, 4, 7 - squint * 0.7);
    oval(9, -6 + squint, 1.6, 2, W);
    line(`M-9 ${-12 - boost * 5}L15 ${-12 + boost * 12}`, K, 3 + boost * 3);
  }
  if (i < 2) oval(-10, 7, 5 + boost * 3, 3 + boost * 2, grit ? R : P);
  if (!grit) {
    if (i === 0) line("M8 11Q15 14 23 6", K, 3);
    if (i === 1) box(17, 12, 6, 8, W, 2, K, 2);
    if (i === 2 || i === 4) line("M7 11q5 4 11 0", K, 2);
    return;
  }
  if (i === 0) {
    path("M-2 14Q0 6 19 9L17 17Q5 22 -2 14Z", W, K, 2.5);
    line("M5 10v5M11 11v5", K, 1.6);
  } else if (i === 1) {
    oval(10, 15, 10, 7, "#812144", K, 3);
    box(9, 9, 11, 9, W, 2, K, 2);
    line("M14 11v6", K, 1.5);
  } else if (i === 2) {
    path("M-10 6Q1 12 21 7Q3 26 -10 6Z", W, K, 2.6);
  } else if (i === 3) {
    path("M7 11Q22 18 34 17Q30 27 17 25Q11 22 7 11Z", W, K, 2.7);
    line("M21 19v5M27 19v4", K, 1.6);
  } else {
    path("M-3 10Q9 12 22 9Q19 26 6 22Z", "#921840", K, 3);
    path("M9 12L18 11L15 19Z", W, null);
  }
  // A single bead peels off near the temple and trails the runner.
  const u = (t * 2.2 + i * 0.33) % 1;
  wash(boost * sin(Math.PI * u), () =>
    group(-22 - 32 * u, -21 - sin(Math.PI * u) * 16, 1, -0.3, () => {
      path("M9 3Q-8 8 -9 0Q-10 -13 9 3Z", B, K, 2.5);
      oval(-4, -2, 2.6, 1.8, W);
    }),
  );
}
export function head(i: number, p: number, t: number, win: boolean, boost: number) {
  const color = colors[i];
  if (i === 1) {
    for (const j of [0, 1])
      group(
        -9 + j * 9,
        -14,
        1,
        -0.7 - 0.33 * j - boost * 0.55 + (0.48 - boost * 0.29) * sin(p - 0.55 * j),
        () => {
          path("M-6 3Q-25 -54 -4 -60Q12 -62 6 -1Z", j ? W : "#c5b0ef", K, 3);
          path("M0 -7Q-16 -52 -4 -54Q4 -50 0 -7", P, null);
        },
      );
  }
  if (i === 2) {
    path(
      `M-26 -2L${-31 - boost * 13} ${-42 + boost * 16}L-3 -22L${14 - boost * 15} ${-39 + boost * 9}L16 -6Z`,
      color,
      K,
      3.5,
    );
    path(`M${-27 - boost * 10} ${-36 + boost * 14}L-21 -16L-11 -23Z`, K, null);
  }
  if (i === 3) {
    path(`M-23 3L-29 -34L-13 -23L${3 - boost * 17} -37L3 -15Z`, color, K, 3);
    group(-19, -19, 1, 0.08 * sin(p - 0.6) + boost * 0.19, () => {
      path("M0 0Q-26 -12 -42 4L-29 5L-53 19L-30 19L-44 35L-16 34Z", K);
      line("M-9 7L-26 11", "#975061", 3);
    });
  }
  if (i === 4) {
    oval(-16, -20, 11, 11, color, K, 3);
    oval(-16, -20, 6, 6, K);
    oval(4, -19, 9, 9, color, K, 3);
  }
  if (i === 2) {
    path("M-26 -12Q4 -38 19 -6L40 -1L17 15Q-3 25 -32 8L-22 4L-34 -3Z", color, K, 3);
    path("M-25 6Q-6 -5 7 7L33 0Q9 30 -25 6Z", W, null);
    oval(36, -2, 6, 5, K);
  } else if (i === 3) {
    path("M-23 6Q-29 -18 -9 -24Q11 -31 20 -9L38 7Q45 26 23 24L4 16L-12 18Z", color, K, 3);
    path("M13 -10L31 8L25 13L7 -6Z", W, null);
    oval(27, 13, 16, 12, "#ffae85", K, 3);
    oval(35 - boost * 2, 10, 3 + boost * 2, 3 + boost * 2, K, null, 0, -0.3);
    path("M-25 -17Q-14 -36 15 -23L23 -14L5 -18L-4 -10L-3 -19Z", K);
  } else {
    oval(-1, 0, 26, 22, color, K, 3.5);
    if (i !== 0) {
      oval(13, 9, 16, 11, W, K, 2.5);
      oval(23, 3, 5, 4, i === 1 ? P : K, K, 2);
    } else {
      path("M-24 -6Q-4 -29 20 -14L23 -6L-24 3Z", R, K, 2);
    }
  }
  if (i === 4) {
    for (let j = 0; j < 5; j++) oval(-17 + (j % 2) * 7, -9 + 6 * j, 2.7, 2.7);
    line("M7 0L14 12", K, 3);
  }
  expression(i, t, win, boost);
}
export function runner(
  i: number,
  t: number,
  distance: number,
  run: boolean = true,
  reach = 0,
  win: boolean = false,
  space = false,
  boost = 0,
) {
  const phase = run ? ((distance - reach * 30) / at(strides, i) + i * 0.176 + 1) % 1 : 0,
    p = T * phase;
  const col = colors[i],
    bun = i === 1,
    cat = i === 4,
    horse = i === 3,
    turtle = i === 0;
  // The rabbit takes off after the rear toes release and lands on the front paws.
  const lift = bun && run ? sin(Math.PI * clamp((phase - 0.18) / 0.365)) * (27 - boost * 8) : 0;
  const bob = run ? sin(p * 2) * (turtle ? 2 : 3.5) : sin(t * 5 + i) * 1.9;
  const y = at([-24, -32, -34, -49, -34], i) + bob - lift + boost * (turtle ? 1 : 3);
  const flex = cat && run ? cos(p) * 10 : 0;
  const rear = -(horse ? 31 : turtle ? 23 : 24) - flex;
  const front = (horse ? 31 : turtle ? 24 : bun ? 12 : 22) + flex;
  function legs(far: boolean) {
    // The cheetah's hips move relative to the nose as the spine flexes.
    limb(
      i,
      far,
      false,
      rear,
      y + 2,
      (phase - (2 * flex) / at(strides, i) + 1) % 1,
      run,
      lift,
      boost,
    );
    limb(i, far, true, front, y + 4, phase, run, lift, boost);
  }
  if (i > 1)
    group(
      rear - 5,
      y - 5,
      1,
      run
        ? (0.23 - boost * 0.11) * sin(p - 0.8) + boost * (horse ? 0.17 : -0.1)
        : 0.16 * sin(t * 4),
      () => {
        if (i === 2) {
          path("M6 4C-28 35 -49 4 -86 -23Q-62 -15 -53 -34Q-11 -41 6 4Z", col, K, 3.5);
          path("M-80 -20Q-42 -18 -51 -32L-28 -30L-43 -17L-32 -14L-53 1Z", W, null);
        } else if (horse) {
          path(
            "M7 4Q-20 -30 -49 -8L-78 -3L-55 3L-79 15Q-63 24 -37 11L-48 20Q-24 20 -16 6Z",
            "#49263d",
            K,
            3,
          );
          line("M-52 8Q-27 -6 -14 0", "#975061", 3);
        } else {
          const d = `M0 0Q-36 19 -52 -9T-88 ${sin(p) * 13 - 12}`;
          line(d, K, 12);
          line(d, Y, 6);
          line("M-60 -18l-5 5M-68 -23l-4 5", K, 4);
        }
      },
    );
  if (bun) oval(rear - 17, y, 12, 12, W, K, 3);
  legs(true);
  group(0, y, 1, 0, () => {
    if (turtle) {
      path("M-44 4Q-45 -36 -6 -38Q26 -40 35 -3L42 4Q5 25 -44 4Z", "#07755b", K, 4);
      path("M-27 -26L-8 -36L8 -31L10 -16L-13 -10Z", "#36d473", K, 3);
      path("M-45 2Q-5 8 33 -3L39 7Q3 26 -46 10Z", Y, K, 3);
    } else {
      path(
        `M${rear - 13} 0Q${rear - 12} -29 0 ${-18 + flex * 0.76}Q${front + 19} -22 ${front + 12} 0Q${front} 22 0 12Q${rear - 16} 23 ${rear - 13} 0Z`,
        col,
        K,
        3.4,
      );
      if (cat)
        for (let j = 0; j < 10; j++)
          oval(rear + 5 + ((front - rear) * j) / 11, -5 + sin(j * 2) * 6, 3, 3);
    }
    const hx = turtle ? 54 + reach * 30 : bun ? 39 : horse ? 54 : cat ? 56 + flex : 49;
    const hy = turtle
      ? -9 - 6 * reach - boost * 5
      : bun
        ? -17 + boost * 4
        : horse
          ? -31 + sin(p) * 4 + boost * 12
          : -11 + boost * 5;
    const neck = `M${front - 5} 0L${hx} ${hy}`;
    line(neck, K, horse ? 34 : 25);
    line(neck, col, horse ? 27 : 18);
    if (!turtle)
      group(front - 8, -14, 1, 0.08 * sin(p - 0.4) + boost * 0.12, () => {
        path(`M0 0l${-34 - boost * 12} -9l12 10l-24 -1L-10 12Z`, teams[i], K, 2.4);
      });
    else
      group(hx - 20, hy - 5, 1, 0.18 * sin(p) + boost * 0.27, () => {
        path(`M4 -5L${-21 - boost * 16} -16L-17 -4L${-27 - boost * 12} 2L2 5Z`, R, K, 2.5);
      });
    group(hx, hy, 1, run ? 0.075 * sin(p + 0.23) : -0.08, () => {
      head(i, p, t + i * 0.32, win, boost);
      if (space) {
        oval(5, -2, 35, 34, "#95dcff2b", B, 3);
        line("M-21 -16q3 -9 13 -11", W, 4);
      }
    });
  });
  legs(false);
  oval(-5, y - (turtle ? 10 : 4), 12, 12, teams[i], K, 2.4);
  type(String(i + 1), -5, y - (turtle ? 10 : 4), 17, K);
}
