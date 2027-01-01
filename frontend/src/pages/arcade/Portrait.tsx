import { useLayoutEffect, useRef } from "react";
import { prefersReducedMotion } from "../roulette/motion";
import { hen } from "./hen";
import { draw, group, K, line, oval, W } from "./ink";
import { head, runner } from "./runners";

type Subject = "hen" | "sprint" | number;

const SPRINT_SPEED = 420;

export function Portrait({ subject, className }: { subject: Subject; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    if (typeof Path2D === "undefined") return;
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const paintSprint = (t: number, distance: number, active: boolean) => {
      ctx.clearRect(0, 0, 360, 360);
      draw(ctx, () => {
        oval(180, 180, 138, 138, W, K, 8);
        if (active) {
          for (let i = 0; i < 3; i++) {
            const x = 258 - ((distance * 0.65 + i * 74) % 165);
            const y = 132 + i * 42;
            line(`M${x} ${y}h${-24 - (i % 2) * 12}`, "#ffcf35", 5);
          }
        }
        group(210, 244, 1.58, -0.14, () => runner(2, t, distance, true, 0, false, false, 0.69));
      });
    };

    if (subject === "sprint") {
      paintSprint(0, 1, false);
      const target = canvas.closest("a, button") ?? canvas;
      let frame = 0;
      let startedAt = 0;

      const tick = (now: number) => {
        const elapsed = Math.max(0, (now - startedAt) / 1000);
        paintSprint(elapsed, 1 + elapsed * SPRINT_SPEED, true);
        frame = requestAnimationFrame(tick);
      };
      const start = () => {
        if (frame || prefersReducedMotion()) return;
        startedAt = performance.now();
        frame = requestAnimationFrame(tick);
      };
      const stop = () => {
        if (!frame) return;
        cancelAnimationFrame(frame);
        frame = 0;
        paintSprint(0, 1, false);
      };

      target.addEventListener("mouseenter", start);
      target.addEventListener("mouseleave", stop);
      target.addEventListener("focusin", start);
      target.addEventListener("focusout", stop);
      return () => {
        if (frame) cancelAnimationFrame(frame);
        target.removeEventListener("mouseenter", start);
        target.removeEventListener("mouseleave", stop);
        target.removeEventListener("focusin", start);
        target.removeEventListener("focusout", stop);
      };
    }

    ctx.clearRect(0, 0, 360, 360);
    draw(ctx, () => {
      if (subject === "hen") {
        oval(180, 312, 107, 13, K);
        group(193, 305, 2.23, -0.13, () => hen(1, 0.37, 0.14));
      } else {
        const scale = [5.6, 3.6, 4.3, 3.05, 5.1][subject] ?? 4;
        group(
          subject === 1 || subject === 3 ? 225 : 168,
          subject === 1 ? 253 : 206,
          scale,
          -0.08,
          () => head(subject, 1.6, 0.37, false, 0),
        );
      }
    });
  }, [subject]);
  return <canvas width={360} height={360} className={className} ref={ref} />;
}
