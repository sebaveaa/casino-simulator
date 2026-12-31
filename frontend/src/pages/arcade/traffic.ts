import { at, B, box, group, K, line, M, oval, P, path, R, sin, star, type, W, Y } from "./ink";

function tire(x: number, y: number, r: number, t: number) {
  oval(x, y, r * 0.61, r, K, K);
  oval(x, y, r * 0.36, r * 0.67, "#837f9f");
  oval(x, y + sin(t * 17) * r * 0.38, 2, 3, W);
}
function passenger(x: number, y: number, t: number, i: number) {
  group(x, y + sin(t * 9 + i) * 1.8, 1, 0, () => {
    oval(0, 0, 10, 11, ["#db7746", "#ffa56a", "#975043"][i % 3], K, 2);
    oval(-3, -7, 10, 6, K);
    oval(2, 1, 2, 2);
    oval(-5, 1, 2, 2);
  });
}
const glass = "#40608e";
function sushiCar(id: number, t: number) {
  const kind = id % 5,
    z = sin(t * 9 + id);
  oval(-4, 3, 65, 17, "#16092699");
  oval(0, -1, 63, 15, P, K, 3);
  oval(0, -6, 60, 13, W, K, 3);
  for (const i of [-1, 1]) tire(i * 31, -19, 13, t);
  group(0, z * 2, 1, 0.04 * z, () => {
    if (kind === 1 || kind === 3) {
      box(-40, -83, 80, 63, "#193b44", 12, K, 4);
      for (let i = 0; i < 4; i++) box(-34 + i * 20, -80, 5, 46, "#28666a", 3);
      oval(0, -81, 40, 20, W, K);
      oval(0, -81, 28, 11, kind === 1 ? R : M, K, 2);
      if (kind === 1)
        for (let i = 0; i < 7; i++)
          oval(-19 + (i % 4) * 13, -86 - 11 * Math.floor(i / 4), 8, 8, "#ff6d31", K, 2);
      else path("M0 -83Q-45 -120 -21 -122Q-1 -116 2 -97Q21 -129 33 -112Q39 -99 0 -83Z", M);
    } else if (kind === 2) {
      path("M-42 -26Q-56 -36 -13 -99Q1 -112 14 -98Q63 -29 43 -23Z", W);
      box(-18, -46, 36, 24, "#21434d", 3, K);
      oval(0, -109 + z * 3, 12, 12, R, K);
    } else {
      box(-46, -86, 91, 67, W, 25, K, 4);
      box(-52, -101, 104, 40, kind === 0 ? "#ff6d4d" : Y, 16, K, 4);
      for (let i = 0; i < 5; i++) line(`M${-35 + i * 19} -95l-8 16l8 10`, W, 4);
      box(-10, -103, 20, 48, "#193b44", 4, K);
      if (kind === 4) path("M14 -99L38 -125L39 -111L55 -113L32 -93Z", R);
    }
    box(-33, -59, 66, 26, glass, 10, K, 3);
    for (const i of [-1, 1]) {
      oval(i * 15, -47, 6, 9, W);
      oval(i * 15, -45 + z, 3, 5);
      oval(i * 26, -26, 6, 5, Y, K, 2);
    }
    line("M-9 -27q9 9 18 0", K, 3);
  });
}
// One complete fleet per cycle. Replays use the same take and paint.
export function impactVehicle(v: number, take: number) {
  const fleet = v === 2 ? [2, 0, 3, 1, 4] : [3, 5, 0, 1, 2, 6, 4];
  const id = at(fleet, take % fleet.length);
  const color = (id + Math.floor(take / fleet.length) * 3) % 7;
  return { id, color };
}
export function vehicle(id: number, v: number, t: number, color = id) {
  if (v === 2) {
    sushiCar(id, t);
    return;
  }
  const van = id === 0 || id === 4,
    truck = id === 2,
    bike = id === 3,
    sport = id === 5;
  const paint = [M, Y, R, P, "#ff7b35", "#a97aff", "#b7d566"][color],
    shade = ["#009f9f", "#ea762c", "#a6394e", "#974076", "#cb3851", "#6349bc", "#588162"][color];
  const wobble = sin(t * at([11, 13, 9, 20, 8, 16, 19], id));
  oval(-6, 1, bike ? 24 : 55, bike ? 9 : 14, "#19152c70");
  if (!bike) oval(0, -12, 55, 18, "#24165755");
  if (bike) {
    tire(0, -9, 17, t);
    group(5, wobble, 1, 0.045 * sin(t * 6), () => {
      box(-32, -95, 54, 47, R, 5, K);
      line("M-31 -84h52", W, 3);
      star(17, -72, 6, Y, 5);
      path("M-23 -34L-21 -69Q-4 -91 13 -67L22 -31Z", Y);
      passenger(-6, -78, t, 1);
      path("M-26 -73Q-32 -107 -5 -107Q22 -107 16 -73L8 -70L7 -85H-17L-18 -70Z", paint);
      line("M-18 -96Q-13 -102 -6 -101", W, 3);
      line("M-22 -86H12", K, 4);
      line("M-21 -56L-31 -46M8 -57L21 -46", K, 8);
      line("M-31 -46H21", K, 6);
      for (const side of [-1, 1]) oval(-5 + side * 25, -46, 5, 5, "#ffa56a", K, 2);
      path("M-23 -51L16 -50L9 -23L-4 -14L-22 -22Z", paint);
      oval(-5, -45, 12, 10, W, K, 3);
      oval(-5, -45, 7, 5, "#ffe396");
      line("M-15 -21q9 -7 21 0", R, 6);
      for (const i of [-1, 1]) {
        line(`M${-5 + i * 23} -48l${i * 5} -13`, K, 3);
        oval(-5 + i * 28, -62, 5, 4, B, K, 2);
      }
    });
    return;
  }
  const top = van ? -122 : truck ? -92 : sport ? -62 : -84;
  for (const side of [-1, 1]) tire(38 * side, -16, 16, t);
  group(
    0,
    wobble * (van ? 2 : id === 6 ? 3 : 0.95),
    1,
    0.018 * wobble + (id === 6 ? 0.055 : 0),
    () => {
      if (truck) {
        box(-43, -130, 86, 73, "#cf6535", 6, K);
        for (let i = 0; i < 11; i++) {
          const x = -32 + (i % 5) * 16,
            y = -117 - Math.floor(i / 5) * 13 + sin(i + t * 8) * 3;
          oval(x, y, 10, 10, [Y, M, R][i % 3], K, 2);
          oval(x - 3, y - 9, 5, 3, "#168954", K, 1);
        }
        for (let i = 0; i < 3; i++) box(-44, -121 + 14 * i, 88, 13, "#ffb54d", 2, K, 2);
      }
      if (sport) box(-43, -72, 86, 11, paint, 3, K);
      if (van || truck) box(-43, top, 86, -top - 23, shade, 11, K);
      else if (!sport) box(-32, top, 64, 30, shade, 8, K);
      // The windshield, hood and axle share the same centreline.
      group(4, 0, 1, 0, () => {
        const roof = top + 12;
        if (van || truck) {
          box(-48, roof, 89, -roof - 14, paint, 11, K, 4);
          box(-41, roof + (van ? 24 : 7), 75, van ? 42 : 31, glass, 6, K, 3);
          if (van) {
            box(-41, roof + 4, 75, 19, K, 4);
            type(id === 0 ? "CHACAÍTO" : "PETARE", -4, roof + 14, 14, id === 0 ? Y : W);
            line("M-44 -38H36", Y, 8);
            line("M-45 -32H36", R, 5);
          }
        } else {
          path(
            sport
              ? "M-50 -18L-46 -39L-26 -58H18L38 -39L42 -18Z"
              : "M-50 -19L-46 -43L-33 -72Q-28 -80 25 -72L38 -43L42 -19Z",
            paint,
          );
          path(sport ? "M-38 -38L-22 -54H14L30 -38Z" : "M-39 -45L-28 -69H20L31 -45Z", glass, K, 3);
          if (id === 1) {
            box(-22, -93, 37, 17, Y, 4, K);
            type("TAXI", -4, -84, 12, K);
          }
        }
        if (!sport) {
          passenger(12, van ? -58 : -54, t, id);
          if (van) passenger(-19, -58, t, 1);
        }
        line(
          van
            ? "M-20 -82l-15 24M-10 -82l-9 14"
            : sport
              ? "M-14 -50l-9 9"
              : "M-18 -68l-13 17M-10 -67l-6 9",
          "#aff5ff",
          4,
        );
        for (const i of [-1, 1]) box(-9 + i * 48, van ? -78 : -48, 11, 10, paint, 3, K, 2);
        box(-51, sport ? -36 : -45, 94, sport ? 23 : 32, paint, sport ? 5 : 10, K);
        box(-51, -22, 95, 10, shade, 4, K, 2);
        if (id === 1) for (let i = 0; i < 8; i++) box(-39 + i * 9, -44 + (i % 2) * 5, 9, 6, K);
        if (id === 6) {
          path("M-42 -44l14 3l-5 11l-11 -6Z", "#b36036", null);
          line("M4 -70l-3 9l7 -3l-4 9", W, 2);
        }
        box(-23, -33, 37, 12, K, 3);
        line("M-18 -28H9", "#a29ebe", 2);
        for (const i of [-1, 1]) {
          const x = -4 + 34 * i;
          if (sport) path(`M${x - 8} -32h16l-4 7h-10Z`, Y, K, 2);
          else oval(x, -30, 8, 7, id === 6 && i === -1 ? K : W, K, 2.5);
          box(x - 4, -20, 9, 4, R, 2);
        }
        box(-13, -22, 18, 8, Y, 2, K, 2);
        if (v === 1) {
          if (van) {
            path("M-48 -108L-41 -126H33L40 -108Z", paint, K, 3);
            for (let j = -1; j <= 1; j++) {
              oval(-4 + j * 24, -117, 9, 5, shade, K, 2);
              oval(-4 + j * 24, -121, 9, 4, paint, K, 2);
            }
          }
          if (truck) line("M-39 -85H31", Y, 5);
          box(-50, -17, 92, 9, W, 2, K, 2);
          box(-16, -21, 24, 9, Y, 2, K, 2);
        }
      });
    },
  );
}
