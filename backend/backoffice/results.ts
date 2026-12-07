import {
  type BackofficeResultGame,
  type BackofficeResults,
  type BackofficeResultTotals,
  BUSINESS_TIME_ZONE,
  backofficePaths,
  businessDateSchema,
  currentBusinessDate,
} from "@casino/shared";
import type { FastifyPluginAsync } from "fastify";
import { sql } from "kysely";
import { z } from "zod";
import type { Db } from "../db/database";
import { AppError } from "../platform/errors";
import { parseWith } from "../platform/http";
import { getBusinessDateBounds } from "./business-date";

const querySchema = z.object({ date: businessDateSchema.optional() });

function totals(settledBets: number, stake: bigint, payout: bigint): BackofficeResultTotals {
  return {
    settledBets,
    stake: stake.toString(),
    payout: payout.toString(),
    net: (stake - payout).toString(),
  };
}

async function getResults(db: Db, date: string): Promise<BackofficeResults> {
  const { startsAt, endsAt } = getBusinessDateBounds(date);
  const hour = sql<number>`extract(hour from settled_at at time zone ${BUSINESS_TIME_ZONE})::int`;
  const groups = await db
    .selectFrom("bets")
    .select([
      "game",
      hour.as("hour"),
      sql<bigint>`count(*)`.as("settled_bets"),
      sql<string>`sum(stake)::text`.as("stake"),
      sql<string>`coalesce(sum(payout), 0)::text`.as("payout"),
    ])
    .where("status", "=", sql.lit("settled"))
    .where("settled_at", ">=", startsAt)
    .where("settled_at", "<", endsAt)
    .groupBy(["game", "hour"])
    .orderBy("game")
    .execute();

  let settledBets = 0;
  let stake = 0n;
  let payout = 0n;
  const games = new Map<
    BackofficeResultGame,
    { settledBets: number; stake: bigint; payout: bigint }
  >();
  const hours = new Map<number, bigint>();
  for (const group of groups) {
    const count = Number(group.settled_bets);
    const groupStake = BigInt(group.stake);
    const groupPayout = BigInt(group.payout);
    const game = games.get(group.game) ?? { settledBets: 0, stake: 0n, payout: 0n };
    game.settledBets += count;
    game.stake += groupStake;
    game.payout += groupPayout;
    games.set(group.game, game);
    hours.set(group.hour, (hours.get(group.hour) ?? 0n) + groupStake - groupPayout);
    settledBets += count;
    stake += groupStake;
    payout += groupPayout;
  }

  const byGame = Array.from(games, ([game, row]) => ({
    game,
    ...totals(row.settledBets, row.stake, row.payout),
  }));
  const byHour = Array.from(hours, ([hour, net]) => ({ hour, net: net.toString() })).sort(
    (a, b) => a.hour - b.hour,
  );
  return { date, total: totals(settledBets, stake, payout), byGame, byHour };
}

export const resultsRoutes: FastifyPluginAsync<{ db: Db }> = async (app, { db }) => {
  app.get(backofficePaths.results, async (request) => {
    const today = currentBusinessDate();
    const { date = today } = parseWith(querySchema, request.query);
    if (date > today) throw new AppError("invalid_request", "The date cannot be in the future");
    return getResults(db, date);
  });
};
