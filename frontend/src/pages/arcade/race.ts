import { faceOff, facingOff } from "./duel";
import {
  at,
  box,
  c,
  cloud,
  confetti,
  cos,
  dots,
  group,
  K,
  line,
  oval,
  path,
  R,
  sin,
  smooth,
  star,
  T,
  type,
  W,
  wash,
  Y,
} from "./ink";
import { choreography, finishX, motion, type Pose, raceTime } from "./pace";
import { colors, head, names, nose, runner, teams } from "./runners";

function crowd(t: number, d: number) {
  box(0, 0, 1200, 200, "#bfe7fa");
  for (let i = 0; i < 4; i++) cloud(i * 350 - d * 0.025, 66, 1);
  for (let j = -1; j < 5; j++)
    group(j * 390 - d * 0.085, 0, 1, 0, () => {
      path("M0 69L14 42L147 20L379 37L390 69Z", K);
      line("M24 52L148 28L365 43", Y, 6);
      for (let i = 0; i < 7; i++) box(i * 49 + 33, 52, 29, 9, W, 4);
    });
  box(0, 64, 1200, 96, "#604382");
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 54; i++) {
      const fan = i + Math.floor((d * 0.19) / 24);
      const x = i * 24 - ((d * 0.19) % 24) + (j % 2) * 12,
        y = 80 + j * 23 - 7 * Math.max(0, sin(t * 8 - fan * 0.35 - j));
      const section = Math.floor(fan / 8);
      const f =
        (fan + j * 3) % 7 === 0
          ? W
          : section % 2
            ? ["#a79ada", "#c8bdf0", "#dbd0ff"][j]
            : ["#ffd568", "#ffdf97", "#fff0c4"][j];
      if (fan % 4 === 0) line(`M${x - 12} ${y - 12}l12 18l13 -20`, K, 4);
      oval(x, y, 11, 11, f, K, 2);
      oval(x - 3, y - 2, 1.5, 3);
      oval(x + 3, y - 2, 1.5, 3);
    }
  for (let i = 0; i < 7; i++)
    group(i * 248 - ((d * 0.37) % 496), 134, 1, 0, () => {
      line("M0 0L-14 -80", K, 4);
      path("M-14 -80L-74 -68L-8 -50Z", i % 2 ? Y : "#b8a6fa", K, 3);
      star(-29, -66, 9, W, 5, 0.5, null);
    });
  box(0, 138, 1200, 40, K);
  for (let i = 0; i < 8; i++)
    group(i * 200 - ((d * 0.55) % 400), 140, 1, 0, () => {
      box(0, 0, 194, 34, i % 2 ? "#ffde82" : W, 4);
      type(i % 2 ? "★ GRAN PREMIO" : "CASINO CLOUD", 97, 18, 20, K);
    });
}
export function jungle(t: number, d: number) {
  box(0, 0, 1200, 180, "#82e2ee");
  oval(879, 86, 69, 69, "#ffeb92");
  cloud(379 - d * 0.005, 73, 0.91);
  cloud(998 - d * 0.005, 96, 1.28);
  group(-d * 0.008, 0, 1, 0, () => {
    path(
      "M0 76L135 56L154 96L297 112L365 88L485 91L553 127L865 141L930 101L1008 97L1032 63L1170 51L1260 76V179H0Z",
      "#5ab5b9",
      null,
    );
  });

  // Keep the single waterfall within the mobile camera throughout the race.
  group(661 - d * 0.012, 0, 1, 0, () => {
    path(
      "M-344 163L-259 106L-251 67L-209 59L-202 28L-89 14L-31 19L-2 26L55 18L120 29L127 67L171 77L189 119L266 166Z",
      "#555079",
      "#243657",
      4,
    );
    path("M-203 34L-91 19L-128 109L-210 135L-174 76Z", "#826281", null);
    path("M-92 20L-60 23L-77 123L-102 133Z M74 26L118 36L137 131L91 104Z", "#a5727b", null);
    path("M-42 27L2 33L45 26L33 96L59 152H-67L-44 82Z", "#27395b", null);
    path(
      "M-206 38L-202 26L-89 12L-30 17L-2 23L55 16L122 27L125 40L70 31L42 34L-1 40L-91 28Z",
      "#8fd65d",
      "#224965",
      3,
    );
    path("M-20 28Q-22 78 -41 149H33Q13 83 17 28Z", "#78dbf0", null);
    path("M-20 28Q-22 94 -42 151L-20 144Q-9 95 -5 28Z M1 28L8 125L11 28Z", W, null);
    for (let i = 0; i < 4; i++) {
      const y = 35 + ((t * 96 + i * 29) % 95);
      const x = at([-8, 12, -3, 17], i);
      line(`M${x} ${y}l${x * 0.15} 14`, "#edffff", 3);
    }
    cloud(-31 + sin(t) * 8, 158, 0.79, "#cbf5eb");
    cloud(28, 158 + sin(t * 1.5) * 4, 0.6, W);
    oval(0, 151, 128, 8, "#d6fcf3");
  });
  group(-d * 0.027, 0, 1, 0, () => {
    path(
      "M0 108Q80 75 220 105T390 118Q537 167 664 161T920 131Q1010 81 1138 113L1380 68V180H0Z",
      "#24998a",
      null,
    );
    path("M0 136Q175 90 330 144T763 164Q875 139 965 153T1212 128L1360 123V180H0Z", "#126363", null);
  });
  for (const x of [252, 1140, 1390]) {
    group(x - d * 0.052, 178, 1, 0, () => {
      path(
        "M0 0Q-29 -3 -46 -34Q-16 -33 -9 -17Q-22 -53 -7 -76Q5 -63 4 -25Q18 -56 53 -47Q38 -18 0 0Z",
        "#23bd80",
        "#123f50",
        3,
      );
      line("M0 0L-6 -57M0 0L32 -35", "#126363", 3);
    });
  }
  line("M0 178H1200", K, 5);
}
function ground(v: number, d: number) {
  box(0, 180, 1200, 400, ["#f79554", "#ffc16a", "#331d60"][v]);
  for (let i = 0; i < 5; i++) {
    const y = 180 + i * 79;
    if (v === 1) {
      box(0, y, 1200, 79, i % 2 ? "#f3b779" : "#f8c488");
      for (let j = 0; j < 7; j++) {
        const x = j * 238 - ((d + i * 73) % 238);
        box(x, y + 24, 46, 4, "#ffe1ae", 2);
        box(x + 118, y + 58, 25, 4, "#e29d65", 2);
        oval(x + 152, y + 57, 4, 2, "#e29d65");
      }
    } else {
      box(0, y, 1200, 79, i % 2 ? "#ffad79" : "#ff9469");
      for (let j = 0; j < 14; j++) {
        const x = j * 103 - (d % 103);
        box(x, y + 21, 46, 3, "#ffcf88", 2);
        box(x + 40, y + 54, 28, 4, "#e57650", 2);
      }
    }
    box(0, y, 1200, 4, [W, "#fff0be", teams[i]][v]);
  }
  box(0, 574, 1200, 6, K);
}
function gate(x: number) {
  box(x, 165, 25, 414, W, 0, K);
  for (let i = 0; i < 32; i++) box(x + 12.5 * (i % 2), 166 + i * 12.5, 12.5, 12.5, K);
  box(x - 43, 124, 110, 45, Y, 6, K, 4);
  type("META", x + 12, 148, 26, K);
}
function portrait(i: number, t: number, x: number, y: number, w: number, h: number) {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  box(x, y, w, h, teams[i]);
  dots(x, y, w * 0.42, h, "#28134235", 10);
  group(x + w * 0.55, y + h * 0.77, 1, 0, () => star(0, 0, w * 0.75, W, 14, 0.36, null));
  group(x + w * 0.45, y + h * 0.96, w / (i === 3 || i === 1 ? 188 : 161), -0.13, () =>
    runner(i, t, 38 + t * 32, true, 0, false, false),
  );
  c.restore();
  box(x, y, w, h, null, 5, K, 5);
}
export function race(
  v: number,
  t: number,
  order: readonly number[] | null,
  mobile: boolean,
  round: number,
  mode: number,
) {
  const width = mobile ? 760 : 1200,
    s = raceTime(t),
    photo = t >= 13;
  const script = order ? choreography(round, order, mode) : [];
  const field = order
    ? script.map((track) => motion(track, s))
    : names.map(() => ({ x: 327, d: 0, travel: 0, boost: 0 }));
  const d = at(field, 0).d;
  const cam = mobile ? 82 : 0;
  c.save();
  c.translate(-cam, 0);
  (v === 0 ? crowd : jungle)(t, d);
  ground(v, d);
  const finish = finishX + 8 * 460 - d;
  if (finish < 1290 && finish > -90) gate(finish);
  drawField(field, s, t);
  c.restore();
  for (let i = 0; i < 5; i++) {
    box(12, 194 + i * 79, 50, 50, teams[i], 25, K, 4);
    type(String(i + 1), 37, 220 + i * 79, 30, K);
  }
  // Two short cutaways on the stadium broadcast. Follow a surge, not the predicted winner.
  if (order && v === 0 && s > 2.25 && s < 8 && (mode !== 1 || s < 5.5)) {
    const mid = s < 5.5 ? at([3.5, 3.1, 4.2], mode) : at([6.52, 7.1, 6.8], mode);
    const amount = smooth((0.79 - Math.abs(s - mid)) / 0.23);
    if (amount > 0) {
      const effort = script.map((track) => motion(track, mid).boost);
      const id = effort.indexOf(Math.max(...effort));
      const boost = at(field, id).boost;
      if (at(effort, id) > 0.35)
        group(width - 282 + 298 * (1 - amount), 12, 0.84, -0.035, () => {
          box(6, 6, 260, 129, K, 13);
          box(0, 0, 260, 129, teams[id], 13, K, 5);
          c.save();
          c.beginPath();
          c.rect(4, 4, 252, 121);
          c.clip();
          for (let j = 0; j < 6; j++)
            box(50 - ((j * 39 + s * 250) % 120), j * 23 + 9, 123, 5, W, 3);
          group(154, 76 + 2 * sin(s * 19), 1.86, -0.08, () => {
            path("M-62 41Q-48 20 -14 1L4 2L-16 44Z", colors[id], K, 3);
            path(
              "M-27 17L-59 8L-51 16L-68 18L-33 25L-9 35L-3 24Z",
              id === 0 ? R : teams[id],
              K,
              2.7,
            );
            head(id, s * 14, t, false, boost);
          });
          c.restore();
          box(9, 83, 49, 37, K, 7);
          type(id + 1, 33, 102, 25, W);
        });
    }
  }
  if (!order) {
    const i = Math.floor(t / 0.6);
    group(v === 1 ? 236 : width * 0.5, 87, 1, -0.035, () => {
      box(-205, -69, 410, 138, K, 13);
      portrait(i, t, -201, -65, 179, 130);
      type(`0${i + 1} / 05`, 0, -31, 22, teams[i], null, 0, "left", true);
      type(at(names, i), 0, 11, 37, W, null, 0, "left");
      box(0, 42, 165 * (t / 0.6 - i), 6, teams[i]);
    });
    return;
  } else if (!photo) {
    const leader = field.reduce((best, pose, i) => (pose.x > at(field, best).x ? i : best), 0);
    const flag =
      s >= 8
        ? "LLEGADA"
        : s > 6
          ? "¡ÚLTIMA RECTA!"
          : s < 0.54
            ? "¡YA!"
            : `1.º  ${at(names, leader)}`;
    const x = 153;
    box(x - 133, 19, 266, 52, K, 8);
    type(flag, x, 46, 27, s > 6 ? Y : W);
    box(x - 133, 76, 266, 12, W, 5, K);
    box(x - 132, 77, (264 * Math.min(8, s)) / 8, 10, R, 5);
  }
  if (mode === 1 && facingOff(t)) {
    faceOff(t, order, width, field);
    return;
  }
  if (photo) {
    const i = at(order, 0),
      j = at(order, 1);
    wash(0.64, () => box(0, 0, width, 580, K));
    confetti(t - 13, width, 580);
    group(width / 2, 280, 1, -0.036, () => {
      box(-337, -219, 692, 464, K, 16);
      box(-350, -229, 692, 464, W, 16, K, 5);
      box(-330, -207, 652, 72, Y, 7, K, 4);
      type(`1.º  ${at(names, i).toUpperCase()}`, 0, -169, 51, K);
      for (const [lane, id] of [i, j].entries()) {
        const y = -119 + lane * 132;
        box(-330, y, 652, 131, teams[id], 0, K, 3);
        dots(-312, y + 9, 150, 106, "#1a153638", 12);
        type(`${lane + 1}.º`, -256, y + 64, 61, K);
        const reach = id === 0 ? 1 : 0;
        const { travel } = motion(at(script, id), 8);
        const flex = id === 4 ? cos((travel / 0.84 / 236 + id * 0.176) * T) * 10 : 0;
        const zoom = id === 3 || id === 1 ? 1.04 : 1.26;
        group(
          173 -
            (finishX - motion(at(script, id), 8).x) * 1.16 -
            zoom * (at(nose, id) + reach * 30 + flex),
          y + 119,
          zoom,
          0,
          () => runner(id, 11, travel / 0.84, true, reach, false, false, 0.9),
        );
      }
      box(174, -118, 5, 260, R);
      type("FOTO", 242, -69, 29, K);
      type("FINAL", 242, -37, 29, K);
      type(order.map((id, k) => `${k + 1} ${at(names, id)}`).join("   "), 0, 184, 23, K);
    });
  }
}

function drawField(field: Pose[], s: number, t: number) {
  for (let i = 0; i < 5; i++) {
    const { x, travel, boost } = at(field, i);
    const y = 249 + i * 79,
      scale = 0.84;
    const reach = i === 0 ? smooth((s - 7.58) / 0.42) * (1 - smooth((s - 8.05) / 0.6)) : 0;
    const flex = i === 4 && s > 0 ? cos((travel / scale / 236 + i * 0.176) * T) * 10 : 0;
    const ax = x - scale * (at(nose, i) + reach * 30 + flex);
    oval(ax, y, 65, 8, "#1e123d58");
    if (s > 0) {
      for (let j = 0; j < 4; j++) {
        const u = (travel / 106 + j / 6) % 1;
        wash((0.6 + boost * 0.4) * (1 - u), () =>
          oval(ax - 31 - u * 121, y - 4 - u * ((j % 3) + 1) * 10, 3 + u * 10, 3 + u * 6, W),
        );
      }
      wash(boost, () => {
        for (let j = 0; j < 3; j++) {
          const dx = ax - 92 - j * 16;
          const dy = y - 14 - j * 13;
          const length = 35 + boost * 43 + 15 * sin(s * 18 + j);
          box(dx - length, dy, length, 4, j === 1 ? Y : W, 3);
        }
      });
    }
    group(ax, y, scale, 0, () => runner(i, t, travel / scale, s > 0, reach, false, false, boost));
  }
}
