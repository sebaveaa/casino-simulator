import {
  type BackofficeActivityDetail,
  type BackofficeActivityItem,
  type BackofficeActivityResponse,
  backofficeActivityQuerySchema,
  backofficePaths,
  currentBusinessDate,
  toAmount,
} from "@casino/shared";
import type { FastifyPluginAsync } from "fastify";
import { type NotNull, sql } from "kysely";
import { z } from "zod";
import type { Db } from "../db/database";
import { AppError } from "../platform/errors";
import { parseWith } from "../platform/http";
import { getBusinessDateBounds } from "./business-date";

const activityParamsSchema = z.object({ id: z.uuid() });

function activityRows(db: Db) {
  return (
    db
      .selectFrom("transactions as t")
      .innerJoin("ledger_entries as e", "e.transaction_id", "t.id")
      .innerJoin("wallets as w", "w.id", "e.wallet_id")
      .leftJoin("bets as b", "b.id", "t.bet_id")
      .select([
        "t.id",
        "t.type",
        "t.bet_id as betId",
        "t.created_at as occurredAt",
        "e.amount",
        "w.user_id as userId",
        "b.game",
        "b.round_id as roundId",
      ])
      // Match the activity index predicate. The owner filter selects the player's ledger entry.
      .where(sql<boolean>`t.type in ('bet', 'payout', 'deposit')`)
      .where("w.user_id", "is not", null)
      .$narrowType<{ type: BackofficeActivityItem["type"]; userId: NotNull }>()
  );
}

type ActivityRow = Awaited<ReturnType<ReturnType<typeof activityRows>["execute"]>>[number];

function toActivityItem(row: ActivityRow): BackofficeActivityItem {
  return { ...row, amount: toAmount(row.amount), occurredAt: row.occurredAt.toISOString() };
}

export const activityRoutes: FastifyPluginAsync<{ db: Db }> = async (app, { db }) => {
  app.get(backofficePaths.activity, async (request): Promise<BackofficeActivityResponse> => {
    const today = currentBusinessDate();
    const { date = today, cursor, limit } = parseWith(backofficeActivityQuerySchema, request.query);
    if (date > today) throw new AppError("invalid_request", "Date cannot be in the future");
    const { startsAt, endsAt } = getBusinessDateBounds(date);
    let query = activityRows(db)
      .where("t.created_at", ">=", startsAt)
      .where("t.created_at", "<", endsAt)
      .orderBy("t.created_at", "desc")
      .orderBy("t.id", "desc")
      .limit(limit + 1);
    if (cursor) {
      // Look the cursor up by ID so pagination retains PostgreSQL's microsecond precision.
      query = query.where(sql<boolean>`(t.created_at, t.id) < (
        select created_at, id from transactions
        where id = ${cursor} and created_at >= ${startsAt} and created_at < ${endsAt}
        and type in ('bet', 'payout', 'deposit')
      )`);
    }
    const rows = await query.execute();
    const items = rows.slice(0, limit).map(toActivityItem);
    return { date, items, nextCursor: rows.length > limit ? (items.at(-1)?.id ?? null) : null };
  });

  app.get(backofficePaths.activityDetail, async (request): Promise<BackofficeActivityDetail> => {
    const { id } = parseWith(activityParamsSchema, request.params);
    const row = await activityRows(db)
      .select([
        "b.status as betStatus",
        "b.stake as betStake",
        "b.payout as betPayout",
        "b.created_at as betCreatedAt",
        "b.settled_at as betSettledAt",
      ])
      .where("t.id", "=", id)
      .executeTakeFirst();
    if (!row) throw new AppError("not_found", "Activity not found");
    const { betStatus, betStake, betPayout, betCreatedAt, betSettledAt, ...activity } = row;
    return {
      ...toActivityItem(activity),
      bet:
        betStatus !== null && betStake !== null && betCreatedAt !== null
          ? {
              status: betStatus,
              stake: toAmount(betStake),
              payout: betPayout === null ? null : toAmount(betPayout),
              createdAt: betCreatedAt.toISOString(),
              settledAt: betSettledAt?.toISOString() ?? null,
            }
          : null,
    };
  });
};
