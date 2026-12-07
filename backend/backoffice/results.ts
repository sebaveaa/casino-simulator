import {
  type BackofficeResults,
  type BackofficeResultTotals,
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
  const groups = await db
    .selectFrom("bets")
    .select([
      "game",
      sql<bigint>`count(*)`.as("settled_bets"),
      sql<string>`sum(stake)::text`.as("stake"),
      sql<string>`coalesce(sum(payout), 0)::text`.as("payout"),
    ])
    .where("status", "=", sql.lit("settled"))
    .where("settled_at", ">=", startsAt)
    .where("settled_at", "<", endsAt)
    .groupBy("game")
    .orderBy("game")
    .execute();

  let settledBets = 0;
  let stake = 0n;
  let payout = 0n;
  const byGame = groups.map((group) => {
    const gameBets = Number(group.settled_bets);
    const gameStake = BigInt(group.stake);
    const gamePayout = BigInt(group.payout);
    settledBets += gameBets;
    stake += gameStake;
    payout += gamePayout;
    return { game: group.game, ...totals(gameBets, gameStake, gamePayout) };
  });

  return { date, total: totals(settledBets, stake, payout), byGame };
}

export const resultsRoutes: FastifyPluginAsync<{ db: Db }> = async (app, { db }) => {
  app.get(backofficePaths.results, async (request) => {
    const today = currentBusinessDate();
    const { date = today } = parseWith(querySchema, request.query);
    if (date > today) throw new AppError("invalid_request", "The date cannot be in the future");
    return getResults(db, date);
  });
};
