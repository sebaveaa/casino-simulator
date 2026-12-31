import { paceForRound } from "../arcade/pace";
import { animate, panorama } from "../arcade/panorama";
import { race } from "../arcade/race";

interface TrackFrame {
  order: readonly number[] | null;
  progress: number;
  round: number;
  variant: number;
  reduced: boolean;
}
export interface TrackScene {
  render(frame: TrackFrame): void;
  onFrame(frame: () => void): () => void;
  destroy(): void;
}

export async function createTrackScene(host: HTMLElement): Promise<TrackScene> {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);
  let screen: ReturnType<typeof panorama>;
  try {
    screen = panorama(canvas, 760);
  } catch (error) {
    canvas.remove();
    throw error;
  }
  let stopIntro: (() => void) | undefined;
  return {
    render({ order, progress, round, variant, reduced }) {
      stopIntro?.();
      const paint = () => {
        const t = order
          ? 3 + 10 * progress
          : reduced
            ? 0
            : ((performance.now() % 12500) * 3) / 12500;
        screen.paint((narrow) => race(variant, t, order, narrow, round, paceForRound(round)));
      };
      paint();
      stopIntro = !order && !reduced ? animate(paint) : undefined;
    },
    onFrame: animate,
    destroy() {
      stopIntro?.();
      screen.destroy();
      canvas.remove();
    },
  };
}
