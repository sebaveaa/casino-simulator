import type { RevealedSeedPairResponse } from "@casino/shared";
import { afterEach, describe, expect, it } from "vitest";
import {
  findRevealedPair,
  latestRevealedPair,
  REVEALED_PAIRS_LIMIT,
  REVEALED_PAIRS_STORAGE_KEY,
  rememberRevealedPair,
} from "./revealedPairs";

function pair(serverSeed: string): RevealedSeedPairResponse {
  return {
    id: crypto.randomUUID(),
    serverSeed,
    serverSeedHash: "a".repeat(64),
    clientSeed: "client",
    revealedAt: "2026-12-08T10:00:00.000Z",
  };
}

afterEach(() => localStorage.clear());

describe("revealed seed pairs", () => {
  it("remembers revealed pairs, finds them by id and knows the latest", () => {
    const first = pair("one");
    const second = pair("two");
    rememberRevealedPair(first);
    rememberRevealedPair(second);
    expect(findRevealedPair(first.id)).toEqual(first);
    expect(findRevealedPair(second.id)).toEqual(second);
    expect(latestRevealedPair()).toEqual(second);
    expect(findRevealedPair(crypto.randomUUID())).toBeNull();
  });

  it("keeps a pair once and only the latest pairs", () => {
    const pairs = Array.from({ length: REVEALED_PAIRS_LIMIT + 2 }, (_, i) => pair(`seed-${i}`));
    for (const p of pairs) rememberRevealedPair(p);
    rememberRevealedPair(pairs.at(-1) as RevealedSeedPairResponse);
    const stored = JSON.parse(localStorage.getItem(REVEALED_PAIRS_STORAGE_KEY) ?? "[]");
    expect(stored).toHaveLength(REVEALED_PAIRS_LIMIT);
    expect(findRevealedPair(pairs[0]?.id ?? "")).toBeNull();
    expect(findRevealedPair(pairs.at(-1)?.id ?? "")).not.toBeNull();
  });

  it("ignores storage that is not a list of revealed pairs", () => {
    localStorage.setItem(REVEALED_PAIRS_STORAGE_KEY, "not json");
    expect(latestRevealedPair()).toBeNull();
    localStorage.setItem(REVEALED_PAIRS_STORAGE_KEY, JSON.stringify([{ id: "x" }, pair("ok")]));
    expect(latestRevealedPair()?.serverSeed).toBe("ok");
    const next = pair("next");
    rememberRevealedPair(next);
    expect(latestRevealedPair()).toEqual(next);
  });
});
