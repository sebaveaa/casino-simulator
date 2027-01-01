import { at, clamp, smooth } from "./ink";

type Burst = [start: number, end: number, weight: number];
interface Lane {
  distance: number;
  cruise: number;
  bursts: Burst[];
}
export type Pose = ReturnType<typeof motion>;

/** Public identity keeps visual choices stable on reconnect and across devices. */
export function sceneIndex(id: string) {
  let value = 0;
  for (const symbol of id) value = (Math.imul(value, 31) + symbol.charCodeAt(0)) >>> 0;
  return value + 1;
}

/** Deterministic 0-based scenery variant from a public round or game identity. */
export function sceneVariant(id: string, count = 2) {
  return sceneIndex(id) % count;
}

// Vary the order of the three styles without rerolling on replay or seek.
export function paceForRound(round: number) {
  const rotation = [1, 2, 0, 2, 1, 0, 1, 0, 2, 0, 1, 2];
  return at(rotation, (round - 1) % rotation.length);
}
export const finishX = 793;
const startX = 327;
const mark = 8;

// Each lane spends a fixed distance budget. A burst adds distance gradually
// and never takes it back. Base pace fills the gaps between efforts.
export function choreography(round: number, order: readonly number[], mode = 0) {
  let state = (round * 3253 + order.reduce((h, n) => h * 5 + n, 0)) >>> 0;
  const sample = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const lanes: Lane[] = [];
  const gaps = at(
    [
      [0, 13 + sample() * 24, 78 + sample() * 53, 154 + sample() * 37, 208 + sample() * 58],
      [0, 5 + sample() * 8, 82 + sample() * 57, 151 + sample() * 48, 215 + sample() * 56],
      [0, 26 + sample() * 40, 81 + sample() * 39, 137 + sample() * 32, 189 + sample() * 53],
    ],
    mode,
  );
  // Pulse weights are fractions of the distance gained on the tracking camera.
  function plan(rank: number, ...bursts: Burst[]) {
    const distance = finishX - startX - at(gaps, rank);
    const cruise = 1 - bursts.reduce((total, pulse) => total + pulse[2], 0);
    lanes[at(order, rank)] = { distance, cruise, bursts };
  }
  const a = sample(),
    b = sample(),
    c = sample();
  if (mode === 0) {
    // A breakaway lasts most of the race. The chaser can start deep in the pack.
    const leader = a < 0.72 ? 1 : 2;
    plan(leader, [0, 2.1 + b, 0.63 + c * 0.1]);
    plan(0, [3.6 + b * 1.32, 8, 0.55 + a * 0.19]);
    plan(3 - leader, [1.05 + c, 5.1 + a, 0.48], [5.9, 8, 0.19]);
    plan(3, [0, 3 + a, 0.32 + 0.23 * b]);
    plan(4, [2 * c, 4.5 + b, 0.29]);
  } else if (mode === 1) {
    // Two front-runners spend similar budgets, answering each other's surges.
    const first = a < 0.5 ? 0 : 1;
    const counter = 1 - first;
    plan(first, [0, 2.1 + b * 0.65, 0.32], [4.3 + c * 0.6, 6.7 + b * 0.45, 0.29]);
    plan(counter, [0.6, 3.62 + b * 0.69, 0.44], [6.04 + c * 0.4, 8, 0.2]);
    plan(2, [0.8, 3.4 + b, 0.28], [4.5, 7.3, 0.22]);
    plan(3, [2.3 + c, 6.2 + b, 0.44]);
    plan(4, [0, 3.1 + c, 0.28]);
  } else {
    // A strong starter, a middle-distance charge and a sustained finisher.
    const sprinter = a < 0.5 ? 3 : 4;
    const last = b > 0.68 ? 1 : 0;
    const second = 2;
    const third = 1 - last;
    plan(sprinter, [0, 1.6 + c * 0.8, 0.8]);
    plan(second, [1.03 + b * 0.65, 3.45 + c, 0.7]);
    plan(third, [3.1 + a, 5.85 + c * 0.65, 0.73]);
    plan(7 - sprinter, [0.6, 3.65 + b, 0.41], [5.3, 7.9, 0.25]);
    plan(last, [0, 2.6 + c, 0.15], [4.9 + a * 0.8, 8, 0.65]);
  }
  return lanes;
}

export function motion({ distance, cruise, bursts }: Lane, s: number) {
  let fraction = cruise * clamp(s / mark);
  let rate = 0;
  for (const [from, to, weight] of bursts) {
    const u = clamp((s - from) / (to - from));
    fraction += weight * smooth(u);
    rate += (weight * 6 * u * (1 - u)) / (to - from);
  }
  const x = startX + distance * fraction;
  const d = 460 * s;
  return { x, d, travel: d + x - startX, boost: smooth((rate * distance - 38) / 103) };
}

// Ease out of the blocks, restore the tracking speed, then enter slow motion.
// The same time maps to the same photo and gait phase after a seek.
export function raceTime(t: number) {
  const elapsed = clamp((t - 3) / 10) * 10;
  const late = Math.max(0, elapsed - 6.7);
  const launch = clamp(elapsed / 0.58);
  return (
    elapsed -
    0.58 * launch * (1 - launch) ** 2 -
    0.43 * (late - 0.36 * (1 - Math.exp(-late / 0.36)))
  );
}
