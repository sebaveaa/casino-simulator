import { type RevealedSeedPairResponse, revealedSeedPairSchema } from "@casino/shared";

/**
 * Revealed seed pairs this browser has seen, newest first. The server shows a revealed server seed
 * only in the rotation response, so the verifier keeps it here to fill it in later (#15). It is
 * public data: losing it loses nothing but a copy-paste.
 */
export const REVEALED_PAIRS_STORAGE_KEY = "casino.revealedSeedPairs";
export const REVEALED_PAIRS_LIMIT = 20;

function readPairs(): RevealedSeedPairResponse[] {
  let stored: unknown;
  try {
    stored = JSON.parse(localStorage.getItem(REVEALED_PAIRS_STORAGE_KEY) ?? "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(stored)) return [];
  return stored.flatMap((item) => {
    const parsed = revealedSeedPairSchema.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });
}

export function rememberRevealedPair(pair: RevealedSeedPairResponse): void {
  const pairs = [pair, ...readPairs().filter((p) => p.id !== pair.id)];
  try {
    localStorage.setItem(
      REVEALED_PAIRS_STORAGE_KEY,
      JSON.stringify(pairs.slice(0, REVEALED_PAIRS_LIMIT)),
    );
  } catch {
    // Storage full or disabled: the panel still shows the seed for this visit.
  }
}

export function findRevealedPair(id: string): RevealedSeedPairResponse | null {
  return readPairs().find((pair) => pair.id === id) ?? null;
}

export function latestRevealedPair(): RevealedSeedPairResponse | null {
  return readPairs()[0] ?? null;
}
