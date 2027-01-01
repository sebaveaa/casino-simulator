import { at, box, c, clamp, cos, dots, group, K, line, path, sin, smooth, T, type, W } from "./ink";
import type { Pose } from "./pace";
import { names, nose, runner, strides, teams } from "./runners";

export function facingOff(t: number) {
  return t > 8.55 && t < 10.56;
}

// Two tracking cameras, in lane order. Keep distance and phase continuous
// through both cuts, even when seeking into the middle of the sprint.
export function faceOff(t: number, order: readonly number[], width: number, field: Pose[]) {
  const cover = smooth((t - 8.55) / 0.23) * (1 - smooth((t - 10.31) / 0.25));
  const push = smooth((t - 8.81) / 1.35);
  const rivals = order.slice(0, 2).sort((a, b) => a - b);
  const center = (at(field, at(rivals, 0)).x + at(field, at(rivals, 1)).x) / 2;
  for (const [row, id] of rivals.entries()) {
    const pose = at(field, id);
    const travel = pose.travel / 0.84;
    const phase = (travel / at(strides, id) + id * 0.176) * T;
    const flex = id === 4 ? cos(phase) * 10 : 0;
    const gain = pose.x - center;
    const zoom = (width < 1000 ? 3.45 : 4.04) * (1 + 0.13 * push);
    const sweat = 0.73 + 0.17 * push + 0.1 * pose.boost;
    const lift =
      id === 1 ? sin(Math.PI * clamp((((phase / T) % 1) - 0.18) / 0.365)) * (27 - sweat * 8) : 0;
    const eyeHeight = at([37, 46, 42, 63, 42], id) + lift * 0.8;
    const offset = (row ? 1 : -1) * (1 - cover) * 335;
    group(width / 2, 290 + offset, 1, -0.024, () => {
      c.beginPath();
      c.rect(-width / 2 - 25, row ? 0 : -320, width + 50, 320);
      c.clip();
      c.translate(-width / 2, row ? 145 : -145);
      box(-30, -180, width + 60, 360, teams[id]);
      dots(-15, -160, width * 0.32, 330, "#19152c30", 16);
      for (let j = 0; j < 23; j++) {
        const y = ((j * 93 + id * 57) % 315) - 159;
        const length = 90 + ((j * 97) % 342);
        const x = width + 35 - ((pose.d * 3.2 + j * 257 + id * 143) % (width + length + 70));
        group(x, y, 1, -0.056, () =>
          path(`M0 0L${length} -7L${length} 9Z`, j % 3 ? "#fffaf09c" : "#19152c29", null),
        );
      }
      const x = width * 0.71 + gain * (width < 1000 ? 1.82 : 2.8) - zoom * (at(nose, id) + flex);
      const y = zoom * eyeHeight + 3 * sin(phase * 0.5);
      group(x, y, zoom, 0, () => runner(id, t, travel, true, 0, false, false, sweat));
      for (let j = 0; j < 4; j++) {
        const x = width - ((pose.d * 4.7 + j * 375) % (width + 345));
        box(x, 118 + j * 9, 144 + j * 54, 6, "#fff9e970", 3);
      }
      group(32, -110, width < 1000 ? 0.85 : 1, 0, () => {
        box(0, 0, 266, 65, K, 9);
        box(8, 8, 48, 49, teams[id], 7);
        type(id + 1, 32, 33, 34, K);
        type(at(names, id).toUpperCase(), 158, 34, 35, W);
      });
      line(`M-25 ${row ? -145 : 145}h${width + 50}`, K, 16);
    });
  }
}
