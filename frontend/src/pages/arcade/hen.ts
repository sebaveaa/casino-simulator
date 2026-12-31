import {
  B,
  box,
  clamp,
  cos,
  group,
  K,
  line,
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

function comb(t: number, tilt: number) {
  group(14, -88, 1, tilt + 0.08 * sin(t * 6), () => {
    path("M-12 3C-39 -4 -38 -29 -18 -19C-23 -39 2 -43 4 -21C18 -41 33 -19 11 3Z", R);
    path("M-18 -8Q0 -5 15 -13L10 1L-13 2Z", "#bf244a", null);
    oval(-8, -28, 4, 3, W);
  });
}
function eyes(t: number, look: number, shock: boolean, happy: boolean) {
  for (const i of [1, -1])
    group(14 + i * 14, -68, i === 1 ? 0.86 : 1, 0, () => {
      if (t % 2.9 > 2.74 || happy) {
        line("M-11 1Q0 -13 11 1", K, 5);
        return;
      }
      oval(0, 0, 15, shock ? 23 : 19, "white", K, 3);
      oval(look * 6, 1, shock ? 4 : 7, shock ? 6 : 10);
      oval(look * 6 + 2, -3, 2.5, 3, W);
    });
}
export function hen(
  v: number,
  t: number,
  leap = 0,
  dip = 0,
  shock: boolean = false,
  win: boolean = false,
) {
  const look = shock ? 1 : Math.tanh(sin(t * 3) * 4),
    flap = win ? sin(t * 19) : leap;
  for (const i of [-1, 1])
    group(i * 13, -22, 1, -i * leap * 0.95, () => {
      line("M0 0L0 15L13 16M0 15L-4 18", K, 13);
      line("M0 0L0 15L13 16M0 15L-4 18", "#ff962b", 6);
    });
  group(0, dip * 10 + sin(t * 4) * 2, 1, -0.12 * leap + 0.06 * dip, () => {
    path("M-23 -26Q-65 -38 -57 -61Q-52 -66 -39 -54Q-57 -81 -36 -74Q-21 -69 -18 -49Z", W);
    path("M24 -45Q51 -55 56 -43Q61 -34 40 -26L13 -28Z", W);
    path("M-33 -55Q-28 -71 -5 -70Q25 -79 35 -49C55 -12 13 -3 -17 -12Q-50 -22 -33 -55Z", W);
    path("M-36 -34Q-2 -5 36 -40Q32 -9 -11 -13Q-31 -17 -36 -34", "#bfb6ec", null);
    path("M-21 -44L-48 -32L-37 -27L-55 -13L-19 -18L-6 -36Z", v === 1 ? B : R);
    group(-2, -36, 1, flap * 1.22 + 0.09 * sin(t * 5), () => {
      path("M0 -6Q-21 -18 -41 -7Q-44 -3 -36 1Q-44 9 -29 10Q-32 18 -15 14Q-1 10 0 -6Z", W);
      line("M-30 1l8 -2M-23 8l8 -4", "#9789bf", 2);
    });
    group(look * 3, shock ? -5 : dip * 3, 1, shock ? -0.14 : 0.055 * look, () => {
      comb(t, -leap * 0.65 + dip * 0.42);
      path(
        "M-21 -66Q-20 -96 11 -96Q42 -98 43 -69L39 -48L32 -50Q29 -40 19 -45Q12 -37 1 -42L-12 -47L-22 -43L-18 -54L-27 -53Z",
        W,
      );
      if (v === 1) {
        box(-26, -91, 71, 13, B, 6, K);
        box(-7, -94, 17, 18, Y, 4, K);
      }
      if (v === 2) {
        path("M-24 -82Q-12 -107 35 -90L46 -80Q13 -88 -24 -69Z", R);
        oval(16, -88, 7, 7, W);
      }
      oval(17, -38, 8, 10, R, K, 3);
      eyes(t, look, shock, win);
      oval(-11, -50, 7, 4, P);
      if (shock || win) oval(33, -43, 10, 13, "#812449", K, 3);
      path("M14 -50Q27 -67 50 -49Q43 -38 14 -50Z", Y, K, 3);
      line("M-11 -84l13 -4M29 -86l7 3", K, 3);
      if (shock || look < -0.8) path("M-28 -81Q-48 -63 -35 -60Q-23 -58 -28 -81Z", B, K, 3);
    });
  });
}
export function dust(age: number) {
  if (age < 0) return;

  if (age < 1.45)
    wash(1 - smooth((age - 0.43) / 0.94), () => {
      for (let i = 0; i < 13; i++)
        oval(
          cos(i * 2.4) * (34 + age * 85),
          -20 - 15 * sin(i * 8) - age * (i % 4) * 18,
          23 + (i % 4) * 4,
          21 + (i % 4) * 4,
          W,
          K,
          2,
        );
    });
  if (age < 0.32)
    group(-104, -76, 0.69, -0.17, () => {
      star(0, 0, 99, Y, 13, 0.64);
      type("PAF", 0, 0, 55, W, K, 10);
    });
  if (age < 0.29) return;
  const u = clamp((age - 0.29) / 2.58);
  group(42 * sin(u * 10) - 42, -6 - 118 * sin(Math.sqrt(u) * Math.PI), 1, cos(u * 10), () => {
    path("M0 0Q-23 -17 4 -39Q19 -29 8 -20L15 -22Q13 -4 0 0Z", W, K, 2.6);
    line("M-5 6L5 -24", K, 2);
  });
}
