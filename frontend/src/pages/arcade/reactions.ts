import { B, box, cos, group, K, line, oval, P, path, R, sin, star, T, W, Y } from "./ink";

const shade = "#c1b5e8",
  orange = "#ff932d";

function eye(t: number, x: number, y: number, side: number, dizzy = false) {
  group(x, y, 1, side * 0.11, () => {
    const blink = (t + 0.045 * side) % 1.23;
    if (blink > 1.08) {
      line("M-10 0q10 6 20 0", K, 4);
      return;
    }
    oval(0, 0, 11, 14, "white", K, 3);
    if (dizzy) {
      group(0, 0, 1, side * 5 * t, () =>
        line("M-7 -3C-2 -15 13 -3 5 6C-2 13 -9 2 -3 -2Q2 -5 2 1", K, 2.8),
      );
    } else {
      const dx = side * 1.7 + 3 * sin(4 * t);
      oval(dx, 1, 4.3, 7);
      oval(dx + 1, -2, 1.8, 2, W);
    }
  });
}
function band(v: number) {
  path("M-26 -4Q-2 -11 25 -5L25 4Q0 -1 -25 6Z", v === 1 ? B : R, K, 3);
  if (v === 1) box(-18, -9, 11, 12, Y, 3, K, 2);
  else oval(-9, -4, 4, 4, W);
}
function comb(t: number) {
  group(0, 0, 1, 0.16 * sin(7 * t), () => {
    path("M-13 1C-37 -16 -22 -24 -13 -17C-12 -35 6 -31 5 -18C18 -30 28 -12 12 0Z", R, K, 3.4);
    path("M-15 -8Q-3 -5 15 -11L11 -2L-11 -1Z", "#bc2556", null);
    oval(-5, -22, 3, 2, W);
  });
}
function foot() {
  const d = "M0 4V-16M0 -16L-10 -21M0 -16L2 -27M0 -16L11 -19";
  line(d, K, 9);
  line(d, orange, 4);
}
function accordion(t: number, v: number) {
  const ring = t - 0.46;
  const bounce = Math.exp(-2.8 * ring) * sin(19 * ring) * 14 + sin(t * 5) * 1.6;
  for (const side of [-1, 1]) group(side * 33, -7, 0.89, side * 1.76, foot);
  for (let j = 0; j < 3; j++) {
    group(0, -10 - j * (8 + bounce * 0.25), 1, 0, () => {
      path("M-31 -8Q-50 -7 -44 2Q-36 9 -14 6Q12 11 39 5Q51 -3 32 -9Z", j === 1 ? shade : W, K, 3.4);
      if (j === 1) line("M-35 -1H29", "#7e70aa", 2);
    });
  }
  group(0, -49 - bounce, 1, 0.08 * sin(8 * t), () => {
    group(0, -15, 0.93, 0.18, () => comb(t));
    path("M-32 11Q-38 1 -29 -14Q-21 -26 5 -25Q36 -23 34 11L42 17Q23 26 -4 21Q-24 26 -40 17Z", W);
    group(0, -16, 1.25, 0, () => band(v));
    eye(t, -11, 0, -1, true);
    eye(t, 11, 0, 1, true);
    oval(-24, 10, 5, 3, P);
    oval(24, 10, 5, 3, P);
    oval(1, 21, 6, 7, R, K, 2.6);
    path("M-12 12Q2 3 13 12L2 20Z", Y, K, 3);
  });
}
export function reaction(t: number, v: number) {
  accordion(t, v);
  const y = -108;
  for (let i = 0; i < 3; i++) {
    const a = t * 4 + (i * T) / 3;
    star(cos(a) * 37, y + sin(a) * 8, 6.7 + sin(a) * 1.1, Y, 5, 0.55, K, 2);
  }
}
