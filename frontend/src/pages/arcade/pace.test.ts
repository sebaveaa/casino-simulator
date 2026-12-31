import { describe, expect, it } from "vitest";
import { choreography, finishX, motion, paceForRound, raceTime, sceneIndex } from "./pace";
import { impactVehicle } from "./traffic";

function permutations(ids: number[]): number[][] {
  if (!ids.length) return [[]];
  return ids.flatMap((id) =>
    permutations(ids.filter((other) => other !== id)).map((tail) => [id, ...tail]),
  );
}

describe("arcade choreography", () => {
  it("crosses in all 120 server orders with every pace and never reverses", () => {
    for (const order of permutations([0, 1, 2, 3, 4]))
      for (const mode of [0, 1, 2]) {
        const lanes = choreography(17, order, mode);
        const arrivals: number[] = [];
        const last = lanes.map(() => -1);
        for (let frame = 0; frame <= 600; frame++) {
          const s = raceTime(3 + frame / 60);
          lanes.forEach((lane, id) => {
            const { x, d, travel } = motion(lane, s);
            if (travel < (last[id] ?? 0)) throw new Error("Runner reversed");
            last[id] = travel;
            if (x + d >= finishX + 460 * 8 && !arrivals.includes(id)) arrivals.push(id);
          });
        }
        expect(arrivals).toEqual(order);
      }
  });
  it("recovers the same frame from the round identity and current time", () => {
    const frame = (id: string) => {
      const n = sceneIndex(id);
      return choreography(n, [4, 2, 1, 0, 3], paceForRound(n)).map((lane) =>
        motion(lane, raceTime(9.3)),
      );
    };
    expect(frame("round-a")).toEqual(frame("round-a"));
    expect(frame("round-a")).not.toEqual(frame("round-b"));
    expect(
      new Set(Array.from({ length: 50 }, (_, i) => paceForRound(sceneIndex(String(i))))).size,
    ).toBe(3);
  });
  it("varies all seven vehicles and paints including motorcycles", () => {
    const fleet = Array.from({ length: 49 }, (_, i) => impactVehicle(1, i));
    expect(new Set(fleet.map(({ id, color }) => id * 7 + color)).size).toBe(49);
    expect(new Set(fleet.slice(0, 5).map((_, i) => impactVehicle(2, i).id)).size).toBe(5);
  });
});
