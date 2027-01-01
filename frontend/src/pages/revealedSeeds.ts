const STORAGE_KEY = "casino.revealedSeeds.v1";

function readMap(): Record<string, string> {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return {};
    const map: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "string") map[key.toLowerCase()] = value;
    }
    return map;
  } catch {
    return {};
  }
}

/** Caches a revealed serverSeed by its SHA-256 hash for the current browser session. */
export function rememberRevealedSeed(serverSeedHash: string, serverSeed: string): void {
  try {
    const map = readMap();
    map[serverSeedHash.trim().toLowerCase()] = serverSeed;
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors in restricted environments.
  }
}

/** Looks up a previously revealed serverSeed matching the given SHA-256 hash. */
export function lookupRevealedSeed(serverSeedHash: string): string | null {
  const key = serverSeedHash.trim().toLowerCase();
  if (!key) return null;
  return readMap()[key] ?? null;
}
