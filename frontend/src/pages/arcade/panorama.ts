import { draw } from "./ink";

// The bitmap follows the container, including when the betting panel wraps.
export function panorama(canvas: HTMLCanvasElement, narrowWidth: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx || typeof Path2D === "undefined") throw new Error("Canvas unavailable");
  let narrow = false;
  let redraw: (() => void) | undefined;
  function resize() {
    const pixels = canvas.clientWidth || 1200;
    narrow = pixels < 640;
    const width = narrow ? narrowWidth : 1200;
    const scale = Math.min(2, Math.max(1, (pixels * window.devicePixelRatio) / width));
    const w = Math.round(width * scale);
    if (canvas.width === w && canvas.height === Math.round(580 * scale)) return;
    canvas.width = w;
    canvas.height = Math.round(580 * scale);
    ctx?.setTransform(w / width, 0, 0, canvas.height / 580, 0, 0);
    redraw?.();
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  return {
    paint(render: (narrow: boolean) => void) {
      redraw = () => draw(ctx, () => render(narrow));
      redraw();
    },
    destroy: () => observer.disconnect(),
  };
}

export function animate(frame: () => void) {
  let id = requestAnimationFrame(tick);
  function tick() {
    id = requestAnimationFrame(tick);
    frame();
  }
  return () => cancelAnimationFrame(id);
}
