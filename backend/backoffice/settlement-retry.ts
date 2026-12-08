import {
  backofficePaths,
  type CrashGame,
  type SettlementOutcome,
  type SettlementRetryResponse,
  settlementRetryRequestSchema,
} from "@casino/shared";
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { getAuth } from "../auth/guard";
import type { Db } from "../db/database";
import { databaseNow } from "../games/chicken-road/view";
import { AppError } from "../platform/errors";
import { parseWith } from "../platform/http";
import type { CrashEventBus } from "../realtime/crash-events";
import type { RaceEventBus } from "../realtime/race-events";
import type { WalletService } from "../wallet/wallet-service";
import { settleCrashBatch } from "../worker/crash-cycle";
import { settleRaceBatch } from "../worker/race-cycle";
import type { SettlementBatch } from "../worker/settlement";
import { selectRounds, toIntervention, toOperationalRound } from "./operations";

export type SettlementRetryDeps = {
  db: Db;
  wallet: WalletService;
  raceEvents: RaceEventBus;
  crashEvents: CrashEventBus;
  raceDurationMs: number;
  /** Overrides the worker's batch size; tests use a small one. */
  settlementBatchSize?: number;
  /** Called when publishing the `settled` event fails; the database already holds the change. */
  onPublishError?: (error: unknown) => void;
};

export type SettlementRetryRequest = { roundId: string; actorId: string; reason: string };

/**
 * One audited settlement attempt on a shared round (#88, `docs/backoffice.md`). In one transaction,
 * on the PostgreSQL clock: a settled round is reported as such; a round without a stored result,
 * or still within its normal settlement time (the same deadline and grace the monitoring uses),
 * is refused with 409 before anything moves; otherwise it runs one batch with the worker's own
 * function, so the locks, the per-bet payout keys and the Wallet/Ledger path are the worker's.
 * Every attempt that is not refused is recorded with its actor, reason and outcome in the same
 * transaction. A `settled` event is published only after the commit.
 */
export async function retrySettlement(
  deps: SettlementRetryDeps,
  { roundId, actorId, reason }: SettlementRetryRequest,
): Promise<SettlementRetryResponse> {
  const { response, settledGame } = await deps.db.transaction().execute(async (trx) => {
    const now = await databaseNow(trx);
    const row = await selectRounds(trx)
      .select("result")
      .where("id", "=", roundId)
      .executeTakeFirst();
    if (!row) throw new AppError("not_found", "Shared round not found");

    let outcome: SettlementOutcome;
    let settledBets = 0;
    if (row.status === "settled") {
      outcome = "already_settled";
    } else {
      if (row.status !== "resolved" || row.result === null) {
        throw new AppError("conflict", "The round has no stored result to settle yet");
      }
      const view = await toOperationalRound(row, now, deps.raceDurationMs);
      if (!view.overdue) {
        throw new AppError("conflict", "The round is still within its normal settlement time");
      }
      const batchDeps = { wallet: deps.wallet, settlementBatchSize: deps.settlementBatchSize };
      const batch: SettlementBatch =
        row.game === "races"
          ? await settleRaceBatch(trx, batchDeps, roundId, now)
          : await settleCrashBatch(trx, batchDeps, roundId, now);
      if (batch.processed) {
        settledBets = batch.settledBets;
        outcome = batch.roundSettled ? "settled" : "batch_processed";
      } else {
        // Not taken: someone holds the row, or settled it since the read above. A new statement
        // sees the latest committed status, so "locked" never hides a finished settlement.
        const current = await trx
          .selectFrom("game_rounds")
          .select("status")
          .where("id", "=", roundId)
          .executeTakeFirstOrThrow();
        outcome = current.status === "settled" ? "already_settled" : "locked";
      }
    }

    const pending = await trx
      .selectFrom("bets")
      .select(({ fn }) => fn.countAll().as("count"))
      .where("round_id", "=", roundId)
      .where("status", "=", "pending")
      .executeTakeFirstOrThrow();
    const inserted = await trx
      .insertInto("settlement_interventions")
      .values({
        round_id: roundId,
        game: row.game,
        actor_id: actorId,
        reason,
        outcome,
        settled_bets: settledBets,
        pending_bets: Number(pending.count),
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    const actor = await trx
      .selectFrom("users")
      .select("email")
      .where("id", "=", actorId)
      .executeTakeFirstOrThrow();
    const after = await selectRounds(trx).where("id", "=", roundId).executeTakeFirstOrThrow();
    return {
      response: {
        intervention: toIntervention({ ...inserted, email: actor.email }),
        round: await toOperationalRound(after, now, deps.raceDurationMs),
      },
      settledGame: outcome === "settled" ? row.game : null,
    };
  });

  if (settledGame !== null) {
    const event = { type: "settled", roundId } as const;
    try {
      if (settledGame === "races") await deps.raceEvents.publish(event);
      else await deps.crashEvents.publish(settledGame as CrashGame, event);
    } catch (error) {
      // Clients catch up from the REST endpoints, as after a failed worker publish.
      deps.onPublishError?.(error);
    }
  }
  return response;
}

const paramsSchema = z.object({ id: z.uuid() });

export const settlementRetryRoutes: FastifyPluginAsync<
  Omit<SettlementRetryDeps, "onPublishError">
> = async (app, deps) => {
  app.post(backofficePaths.settlementRetries, async (request, reply) => {
    const { id } = parseWith(paramsSchema, request.params);
    const { reason } = parseWith(settlementRetryRequestSchema, request.body);
    const response = await retrySettlement(
      {
        ...deps,
        onPublishError: (error) =>
          request.log.warn({ err: error, roundId: id }, "settled event publish failed"),
      },
      { roundId: id, actorId: getAuth(request).id, reason },
    );
    return reply.code(201).send(response);
  });
};
