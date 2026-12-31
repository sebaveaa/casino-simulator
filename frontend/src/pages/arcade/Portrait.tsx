import { useLayoutEffect, useRef } from "react";
import { hen } from "./hen";
import { draw, group, K, oval, W } from "./ink";
import { head, runner } from "./runners";

type Subject = "hen" | "sprint" | number;
export function Portrait({ subject, className }: { subject: Subject; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    if (typeof Path2D === "undefined") return;
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, 360, 360);
    draw(ctx, () => {
      if (subject === "hen") {
        oval(180, 312, 107, 13, K);
        group(193, 305, 2.23, -0.13, () => hen(1, 0.37, 0.14));
      } else if (subject === "sprint") {
        oval(180, 180, 138, 138, W, K, 8);
        group(210, 244, 1.58, -0.14, () => runner(2, 0, 1, true, 0, false, false, 0.69));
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
