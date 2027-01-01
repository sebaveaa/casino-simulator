import {
  CRASH_HISTORY_MAX_LIMIT,
  type CrashGame,
  type CrashRound,
  crashRoundSchema,
} from "@casino/shared";
import type { Db } from "../../db/database";
import type { Cache } from "../../platform/cache";
import { getCrashHistory } from "./rounds";

/**
 * Short on purpose: the worker deletes the key after every resolve and settle, and the TTL only
 * bounds how stale the history can be when that delete fails (README §6.1).
 */
export const CRASH_HISTORY_TTL_SECONDS = 30;

const historySchema = crashRoundSchema.array();

/**
 * One key per game holds the longest history the API serves; every `limit` is a slice of it, so the
 * worker invalidates a single known key and never has to scan for one key per limit.
 */
export function crashHistoryKey(game: CrashGame): string {
  return `crash:rounds:${game}`;
}

/** The latest finished rounds of `game`, newest first, read through the cache. */
export async function getCachedCrashHistory(
  cache: Cache,
  db: Db,
  game: CrashGame,
  limit: number,
): Promise<CrashRound[]> {
  const rounds = await cache.getOrLoad(
    crashHistoryKey(game),
    CRASH_HISTORY_TTL_SECONDS,
    () => getCrashHistory(db, game, CRASH_HISTORY_MAX_LIMIT),
    { parse: (value) => historySchema.parse(value) },
  );
  return rounds.slice(0, limit);
}
