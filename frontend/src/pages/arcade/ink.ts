// Original cel artwork. Coordinates are local to each joint.
export const K = "#19152c",
  W = "#fff9e9",
  Y = "#ffcc32",
  R = "#ff513c",
  M = "#44edbb",
  B = "#55cbff",
  P = "#ff7fb7",
  T = Math.PI * 2;
export const { sin, cos } = Math,
  clamp = (n: number) => Math.max(0, Math.min(1, n)),
  smooth = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n));
export let c: CanvasRenderingContext2D;
export function draw(ctx: CanvasRenderingContext2D, fn: () => void) {
  const previous = c;
  c = ctx;
  c.lineJoin = c.lineCap = "round";
  try {
    fn();
  } finally {
    c = previous;
  }
}
export function group(x: number, y: number, s: number, a: number, fn: () => void) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(s, s);
  fn();
  c.restore();
}
export function wash(alpha: number, fn: () => void) {
  c.save();
  c.globalAlpha *= clamp(alpha);
  fn();
  c.restore();
}
function paint(p: Path2D, f: string | null | undefined, l: string | null | undefined, w: number) {
  if (f) {
    c.fillStyle = f;
    c.fill(p);
  }
  if (l && w) {
    c.lineWidth = w;
    c.strokeStyle = l;
    c.stroke(p);
  }
}
export function path(
  d: string,
  f: string | null | undefined = K,
  l: string | null | undefined = K,
  w = 4,
) {
  paint(new Path2D(d), f, l, w);
}
export function line(d: string, l: string | null | undefined = K, w = 4) {
  path(d, null, l, w);
}
export function box(
  x: number,
  y: number,
  w: number,
  h: number,
  f: string | null | undefined,
  r = 0,
  l: string | null | undefined = null,
  b = 3,
) {
  const p = new Path2D();
  p.roundRect(x, y, w, h, r);
  paint(p, f, l, b);
}
export function oval(
  x: number,
  y: number,
  rx: number,
  ry: number,
  f: string | null | undefined = K,
  l: string | null | undefined = null,
  w = 4,
  a = 0,
) {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, a, 0, T);
  paint(p, f, l, w);
}
export function type(
  t: string | number | undefined,
  x: number,
  y: number,
  h: number,
  f: string | null | undefined = W,
  l: string | null | undefined = null,
  w = 4,
  align: CanvasTextAlign = "center",
  mono = false,
) {
  c.fillStyle = f ?? K;
  c.font = `800 ${h}px ${mono ? '"Space Mono"' : '"Bricolage Grotesque Variable",sans-serif'}`;
  c.textAlign = align;
  c.textBaseline = "middle";
  if (l) {
    c.strokeStyle = l;
    c.lineWidth = w;
    c.strokeText(String(t), x, y);
  }
  c.fillText(String(t), x, y);
}
export function star(
  x: number,
  y: number,
  r: number,
  f: string | null | undefined = Y,
  n = 4,
  inner = 0.32,
  l: string | null | undefined = K,
  w = 3,
) {
  let d = "";
  for (let i = 0; i < n * 2; i++) {
    const a = (i * Math.PI) / n,
      b = i % 2 ? inner * r : r;
    d += `${(i ? "L" : "M") + (x + sin(a) * b)} ${y - cos(a) * b}`;
  }
  path(`${d}Z`, f, l, w);
}
export function dots(x: number, y: number, w: number, h: number, color: string, step = 9) {
  for (let j = 0; j < h / step; j++)
    for (let i = 0; i < w / step; i++)
      oval(x + (i + (j % 2) / 2) * step, y + j * step, 2, 2, color);
}
export function confetti(t: number, width: number, height: number) {
  for (let i = 0; i < 84; i++)
    group(
      (i * 351.1 + sin(i + t * 4) * 54) % width,
      ((i * 123.7 + t * (130 + (i % 9) * 20)) % (height + 100)) - 50,
      1,
      t * 4 + i,
      () => box(-5, -9, 10, 18, [R, Y, M, P, B][i % 5], 1, K, 2),
    );
}
export function cloud(x: number, y: number, s: number, color: string = W) {
  group(x, y, s, 0, () =>
    path(
      "M-87 0Q-86 -16 -63 -14Q-52 -43 -23 -29C-14 -76 47 -65 42 -25Q73 -31 73 -8L99 0Z",
      color,
      null,
    ),
  );
}

export function at<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new RangeError(`Unknown artwork index ${index}`);
  return item;
}
