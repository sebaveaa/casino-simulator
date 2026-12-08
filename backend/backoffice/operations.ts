import {
  type AgingIndividualGame,
  type BackofficeOperationsResponse,
  type BackofficeRoundDetail,
  backofficePaths,
  CRASH_GAMES,
  computeRoundOutcome,
  createRng,
  impactAtMs,
  type OperationalBet,
  type OperationalRound,
  resolveCrash,
  type SettlementIntervention,
  toAmount,
} from "@casino/shared";
import type { FastifyPluginAsync } from "fastify";
import { sql } from "kysely";
import { z } from "zod";
import type { Db } from "../db/database";
import type { Bet, GameRound } from "../db/schema";
import { BLACKJACK_ABANDON_MS } from "../games/blackjack/expiry";
import { CHICKEN_ROAD_ABANDON_MS } from "../games/chicken-road/expiry";
import { databaseNow } from "../games/chicken-road/view";
import { AppError } from "../platform/errors";
import { parseWith } from "../platform/http";

const limit = 50;
const recentBetWindowMs = 5 * 60_000;
// Allow several worker ticks and the normal close lock timeout before flagging a round.
const roundGraceMs = 10_000;
const roundGames = ["races", ...CRASH_GAMES] as const;
const roundParamsSchema = z.object({ id: z.uuid() });

const betColumns = [
  "id",
  "user_id",
  "game",
  "round_id",
  "status",
  "stake",
  "payout",
  "created_at",
] as const;
type BetDisplayRow = Pick<Bet, (typeof betColumns)[number]>;

function toOperationalBet(row: BetDisplayRow): OperationalBet {
  return {
    id: row.id,
    userId: row.user_id,
    game: row.game,
    roundId: row.round_id,
    status: row.status,
    stake: toAmount(row.stake),
    payout: row.payout === null ? null : toAmount(row.payout),
    createdAt: row.created_at.toISOString(),
  };
}

export function selectRounds(db: Db) {
  return db
    .selectFrom("game_rounds")
    .select([
      "id",
      "game",
      "status",
      "opens_at",
      "closes_at",
      "resolved_at",
      "settled_at",
      "server_seed",
    ])
    .where("game", "in", roundGames)
    .$narrowType<{ game: OperationalRound["game"] }>();
}

export type RoundDisplayRow = Pick<
  GameRound,
  "id" | "status" | "opens_at" | "closes_at" | "resolved_at" | "settled_at" | "server_seed"
> & { game: OperationalRound["game"] };

async function nextTransitionAt(
  row: RoundDisplayRow,
  raceDurationMs: number,
): Promise<Date | null> {
  switch (row.status) {
    case "open":
      return row.closes_at;
    case "closed": {
      // The worker resolves a closed race on its next tick. We only store the close deadline.
      if (row.game === "races") return row.closes_at;
      const rng = createRng(await computeRoundOutcome(row.server_seed, row.id));
      return new Date(row.closes_at.getTime() + impactAtMs(resolveCrash(rng).crashHundredths));
    }
    case "resolved": {
      const resolvedAt = row.resolved_at ?? row.closes_at;
      const waitMs = row.game === "races" ? raceDurationMs : 0;
      return new Date(resolvedAt.getTime() + waitMs);
    }
    case "settled":
      return null;
  }
}

export async function toOperationalRound(
  row: RoundDisplayRow,
  now: Date,
  raceDurationMs: number,
): Promise<OperationalRound> {
  const nextAt = await nextTransitionAt(row, raceDurationMs);
  const overdue = nextAt !== null && now.getTime() >= nextAt.getTime() + roundGraceMs;
  return {
    id: row.id,
    game: row.game,
    status: row.status,
    opensAt: row.opens_at.toISOString(),
    closesAt: row.closes_at.toISOString(),
    resolvedAt: row.resolved_at?.toISOString() ?? null,
    settledAt: row.settled_at?.toISOString() ?? null,
    // Before impact, even the transition timestamp would disclose the crash outcome.
    expectedNextAt:
      row.game !== "races" && row.status === "closed" ? null : (nextAt?.toISOString() ?? null),
    overdue,
  };
}

/** A round's interventions, newest first, with the actor's email (#88). */
export async function listInterventions(
  db: Db,
  roundId: string,
): Promise<SettlementIntervention[]> {
  const rows = await db
    .selectFrom("settlement_interventions as i")
    .innerJoin("users as u", "u.id", "i.actor_id")
    .select([
      "i.id",
      "i.round_id",
      "i.actor_id",
      "u.email",
      "i.reason",
      "i.outcome",
      "i.settled_bets",
      "i.pending_bets",
      "i.created_at",
    ])
    .where("i.round_id", "=", roundId)
    .orderBy("i.created_at", "desc")
    .orderBy("i.id", "desc")
    .limit(limit)
    .execute();
  return rows.map(toIntervention);
}

export function toIntervention(row: {
  id: string;
  round_id: string;
  actor_id: string;
  email: string;
  reason: string;
  outcome: SettlementIntervention["outcome"];
  settled_bets: number;
  pending_bets: number;
  created_at: Date;
}): SettlementIntervention {
  return {
    id: row.id,
    roundId: row.round_id,
    actorId: row.actor_id,
    actorEmail: row.email,
    reason: row.reason,
    outcome: row.outcome,
    settledBets: row.settled_bets,
    pendingBets: row.pending_bets,
    createdAt: row.created_at.toISOString(),
  };
}

async function listAgingGames(db: Db, now: Date): Promise<AgingIndividualGame[]> {
  // Both individual engines append actions with an ISO timestamp and use creation as the fallback.
  const lastActivityAt = sql<Date>`coalesce((actions -> -1 ->> 'at')::timestamptz, created_at)`;
  const blackjackCutoff = new Date(now.getTime() - BLACKJACK_ABANDON_MS);
  const chickenRoadCutoff = new Date(now.getTime() - CHICKEN_ROAD_ABANDON_MS);
  const rows = await db
    .selectFrom("bets")
    .select(betColumns)
    .select(lastActivityAt.as("last_activity_at"))
    .where(sql<boolean>`status = 'in_progress'`)
    .where("round_id", "is", null)
    .where(
      "created_at",
      "<=",
      new Date(Math.max(blackjackCutoff.getTime(), chickenRoadCutoff.getTime())),
    )
    .where((eb) =>
      eb.or([
        eb.and([eb("game", "=", "blackjack"), eb(lastActivityAt, "<=", blackjackCutoff)]),
        eb.and([eb("game", "=", "chicken-road"), eb(lastActivityAt, "<=", chickenRoadCutoff)]),
      ]),
    )
    .orderBy("created_at")
    .orderBy("id")
    .limit(limit)
    .execute();
  return rows.map((row) => {
    const abandonMs = row.game === "blackjack" ? BLACKJACK_ABANDON_MS : CHICKEN_ROAD_ABANDON_MS;
    return {
      ...toOperationalBet(row),
      lastActivityAt: row.last_activity_at.toISOString(),
      expiresAt: new Date(row.last_activity_at.getTime() + abandonMs).toISOString(),
    };
  });
}

export const operationsRoutes: FastifyPluginAsync<{ db: Db; raceDurationMs: number }> = async (
  app,
  { db, raceDurationMs },
) => {
  const snapshot = () =>
    db.transaction().setIsolationLevel("repeatable read").setAccessMode("read only");

  app.get(
    backofficePaths.operations,
    (): Promise<BackofficeOperationsResponse> =>
      snapshot().execute(async (trx) => {
        const now = await databaseNow(trx);
        const recentBets = await trx
          .selectFrom("bets")
          .select(({ fn }) => fn.countAll().as("count"))
          .where("created_at", ">=", new Date(now.getTime() - recentBetWindowMs))
          .where("created_at", "<=", now)
          .executeTakeFirstOrThrow();
        const roundsToSettle = await trx
          .selectFrom("game_rounds")
          .select(({ fn }) => fn.countAll().as("count"))
          .where("game", "in", roundGames)
          .where(sql<boolean>`status <> 'settled'`)
          .where("status", "in", ["closed", "resolved"])
          .executeTakeFirstOrThrow();
        const pendingBets = await trx
          .selectFrom("bets")
          .select(betColumns)
          .where(sql<boolean>`status = 'pending'`)
          .orderBy("created_at")
          .orderBy("id")
          .limit(limit)
          .execute();
        const activeRounds = await selectRounds(trx)
          .where(sql<boolean>`status <> 'settled'`)
          .orderBy("opens_at")
          .orderBy("id")
          .limit(limit)
          .execute();
        const rounds = await Promise.all(
          activeRounds.map((row) => toOperationalRound(row, now, raceDurationMs)),
        );
        return {
          acceptedBetsLastFiveMinutes: Number(recentBets.count),
          roundsAwaitingSettlement: Number(roundsToSettle.count),
          pendingBets: pendingBets.map(toOperationalBet),
          overdueRounds: rounds.filter((round) => round.overdue),
          agingIndividualGames: await listAgingGames(trx, now),
          limit,
        };
      }),
  );

  app.get(backofficePaths.round, async (request): Promise<BackofficeRoundDetail> => {
    const { id } = parseWith(roundParamsSchema, request.params);
    return snapshot().execute(async (trx) => {
      const now = await databaseNow(trx);
      const row = await selectRounds(trx).where("id", "=", id).executeTakeFirst();
      if (!row) throw new AppError("not_found", "Shared round not found");
      const bets = await trx
        .selectFrom("bets")
        .select(betColumns)
        .where("round_id", "=", id)
        .orderBy(sql`status = 'settled'`)
        .orderBy("created_at")
        .orderBy("id")
        .limit(limit)
        .execute();
      return {
        round: await toOperationalRound(row, now, raceDurationMs),
        bets: bets.map(toOperationalBet),
        interventions: await listInterventions(trx, id),
        limit,
      };
    });
  });
};
