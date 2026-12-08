import { randomBytes, randomUUID } from "node:crypto";
import {
  BACKOFFICE_PREFIX,
  backofficePaths,
  backofficeRoundDetailSchema,
  type CrashEvent,
  type CrashGame,
  crashPayout,
  MAX_MULTIPLIER_HUNDREDTHS,
  type RaceEvent,
  racePayout,
  settlementRetryResponseSchema,
} from "@casino/shared";
import Fastify from "fastify";
import { sql } from "kysely";
import { Migrator } from "kysely/migration";
import pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Db } from "../db/database";
import { migrations } from "../db/migrations";
import type { RoundStatus } from "../db/schema";
import { registerErrorHandlers } from "../platform/errors";
import { postgresTypes } from "../platform/postgres";
import { createMemoryCrashEventBus } from "../realtime/crash-events";
import { createMemoryRaceEventBus } from "../realtime/race-events";
import { postgresWalletService } from "../wallet/postgres-wallet-service";
import { scopedKey } from "../wallet/wallet-service";
import { advanceRaces } from "../worker/race-cycle";
import { operationsRoutes } from "./operations";
import {
  retrySettlement,
  type SettlementRetryDeps,
  settlementRetryRoutes,
} from "./settlement-retry";

const RACE_DURATION_MS = 20_000;
const WINNER = 2;
const LOSER = 3;
const reason = "Worker stopped after the race; settling by hand";

/**
 * The retry acts on one round by id, but `advanceRaces` (used for the concurrency case) works on
 * the whole database, so this file runs in a schema of its own, truncated between tests.
 */
describe.skipIf(!process.env.TEST_DATABASE_URL)("retrySettlement", () => {
  const schema = `settlement_retry_${randomBytes(6).toString("hex")}`;
  let adminPool: pg.Pool;
  let db: Db;
  let raceEvents: RaceEvent[];
  let crashEvents: { game: CrashGame; event: CrashEvent }[];
  let deps: SettlementRetryDeps;
  let operatorId: string;

  beforeAll(async () => {
    adminPool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL });
    await adminPool.query(`create schema ${schema}`);
    db = createDatabase(
      new pg.Pool({
        connectionString: process.env.TEST_DATABASE_URL,
        options: `-c search_path=${schema}`,
        types: postgresTypes,
      }),
    );
    const migrator = new Migrator({
      db,
      provider: { getMigrations: async () => migrations },
      migrationTableSchema: schema,
    });
    const { error } = await migrator.migrateToLatest();
    if (error) throw error;
  });

  afterAll(async () => {
    await db?.destroy();
    await adminPool?.query(`drop schema if exists ${schema} cascade`);
    await adminPool?.end();
  });

  beforeEach(async () => {
    // TRUNCATE skips the append-only row triggers, which is fine for a throwaway schema.
    await sql`truncate settlement_interventions, ledger_entries, transactions, bets, blackjack_shoes, game_rounds, seed_pairs, wallets, users`.execute(
      db,
    );
    await sql`insert into wallets (kind, balance) values ('issuance', 0), ('house', 0)`.execute(db);
    const operator = await db
      .insertInto("users")
      .values({ email: "operator@test.local", password_hash: "fixture", role: "operator" })
      .returning("id")
      .executeTakeFirstOrThrow();
    operatorId = operator.id;
    raceEvents = [];
    crashEvents = [];
    const races = createMemoryRaceEventBus();
    races.subscribe((event) => raceEvents.push(event));
    const crash = createMemoryCrashEventBus();
    for (const game of ["dino-crash", "aviator"] as const) {
      crash.subscribe(game, (event) => crashEvents.push({ game, event }));
    }
    deps = {
      db,
      wallet: postgresWalletService,
      raceEvents: races,
      crashEvents: crash,
      raceDurationMs: RACE_DURATION_MS,
      settlementBatchSize: 2,
    };
  });

  const dbNow = async () =>
    (await sql<{ now: Date }>`select now() as now`.execute(db)).rows[0]?.now as Date;

  /** A shared round whose result is already stored, resolved `resolvedAgoMs` before now. */
  async function round(
    game: "races" | CrashGame,
    status: RoundStatus,
    resolvedAgoMs: number,
    result: object | null = game === "races"
      ? { winner: WINNER, order: [WINNER, 0, 1, LOSER, 4] }
      : { crashHundredths: MAX_MULTIPLIER_HUNDREDTHS, outcome: "cap" },
  ): Promise<string> {
    const now = await dbNow();
    const resolvedAt = new Date(now.getTime() - resolvedAgoMs);
    const row = await db
      .insertInto("game_rounds")
      .values({
        game,
        status,
        server_seed: "fixture-seed",
        server_seed_hash: "fixture-hash",
        opens_at: new Date(resolvedAt.getTime() - 60_000),
        closes_at: new Date(resolvedAt.getTime() - 30_000),
        result: status === "resolved" || status === "settled" ? JSON.stringify(result) : null,
        resolved_at: status === "resolved" || status === "settled" ? resolvedAt : null,
        settled_at: status === "settled" ? resolvedAt : null,
      })
      .returning("id")
      .executeTakeFirstOrThrow();
    return row.id;
  }

  /** A funded player whose stake went to the house through the ledger, as `placeRaceBet` does. */
  async function bet(
    roundId: string,
    game: "races" | CrashGame,
    selection: object,
    stake = 100n,
  ): Promise<{ userId: string; betId: string; stake: bigint }> {
    return db.transaction().execute(async (trx) => {
      const user = await trx
        .insertInto("users")
        .values({ email: `${randomUUID()}@test.local`, password_hash: "fixture" })
        .returning("id")
        .executeTakeFirstOrThrow();
      await postgresWalletService.createPlayerWallet(trx, user.id);
      await postgresWalletService.transfer(trx, {
        from: "issuance",
        to: { userId: user.id },
        amount: 1000n,
        type: "deposit",
        idempotencyKey: scopedKey("deposit", user.id, randomUUID()),
      });
      const inserted = await trx
        .insertInto("bets")
        .values({
          user_id: user.id,
          game,
          round_id: roundId,
          seed_pair_id: null,
          nonce: null,
          stake,
          selection: JSON.stringify(selection),
          actions: null,
          result: null,
          status: "pending",
          settled_at: null,
        })
        .returning("id")
        .executeTakeFirstOrThrow();
      await postgresWalletService.transfer(trx, {
        from: { userId: user.id },
        to: "house",
        amount: stake,
        type: "bet",
        idempotencyKey: scopedKey("bet", user.id, inserted.id),
        betId: inserted.id,
      });
      return { userId: user.id, betId: inserted.id, stake };
    });
  }

  const raceBet = (roundId: string, animal: number, stake?: bigint) =>
    bet(roundId, "races", { animal }, stake);

  const retry = (roundId: string, overrides: Partial<SettlementRetryDeps> = {}) =>
    retrySettlement({ ...deps, ...overrides }, { roundId, actorId: operatorId, reason });

  const roundStatus = async (roundId: string) =>
    (
      await db
        .selectFrom("game_rounds")
        .select("status")
        .where("id", "=", roundId)
        .executeTakeFirstOrThrow()
    ).status;

  const transactionCount = async () =>
    Number(
      (
        await db
          .selectFrom("transactions")
          .select((eb) => eb.fn.countAll().as("n"))
          .executeTakeFirstOrThrow()
      ).n,
    );

  const payoutCount = async (betId: string) =>
    Number(
      (
        await db
          .selectFrom("transactions")
          .select((eb) => eb.fn.countAll().as("n"))
          .where("bet_id", "=", betId)
          .where("type", "=", "payout")
          .executeTakeFirstOrThrow()
      ).n,
    );

  const interventions = (roundId: string) =>
    db
      .selectFrom("settlement_interventions")
      .selectAll()
      .where("round_id", "=", roundId)
      .orderBy("created_at")
      .orderBy("id")
      .execute();

  /** The checks of `load/reconcile.sql`: zero-sum transactions, no drift, no duplicate payouts. */
  async function expectLedgerConsistent() {
    const unbalanced = await sql<{ id: string }>`
      select transaction_id as id from ledger_entries
      group by transaction_id having sum(amount) <> 0`.execute(db);
    expect(unbalanced.rows).toEqual([]);
    const drift = await sql<{ id: string }>`
      select w.id from wallets w
      left join ledger_entries e on e.wallet_id = w.id
      group by w.id, w.balance having w.balance <> coalesce(sum(e.amount), 0)`.execute(db);
    expect(drift.rows).toEqual([]);
    const total = await sql<{ total: string }>`
      select coalesce(sum(balance), 0)::text as total from wallets`.execute(db);
    expect(total.rows[0]?.total).toBe("0");
    const duplicates = await sql<{ bet_id: string }>`
      select bet_id from transactions where type = 'payout' and bet_id is not null
      group by bet_id having count(*) > 1`.execute(db);
    expect(duplicates.rows).toEqual([]);
  }

  it.each([
    ["not_yet_resolved", "closed" as const, 120_000],
    ["still_within_its_settlement_time", "resolved" as const, 1000],
  ])("should_reject_with_409_and_move_no_money_when_the_round_is_%s", async (_, status, ago) => {
    const roundId = await round("races", status, ago);
    await raceBet(roundId, WINNER);
    const before = await transactionCount();

    await expect(retry(roundId)).rejects.toMatchObject({ code: "conflict", statusCode: 409 });

    expect(await transactionCount()).toBe(before);
    expect(await roundStatus(roundId)).toBe(status);
    expect(await interventions(roundId)).toEqual([]);
    expect(raceEvents).toEqual([]);
  });

  it("should_answer_404_when_the_round_does_not_exist", async () => {
    await expect(retry(randomUUID())).rejects.toMatchObject({ code: "not_found" });
  });

  it("should_report_progress_by_batch_and_settle_only_when_no_bet_is_left", async () => {
    const roundId = await round("races", "resolved", 120_000);
    const winners = [await raceBet(roundId, WINNER, 100n), await raceBet(roundId, WINNER, 200n)];
    const loser = await raceBet(roundId, LOSER, 300n);

    const first = await retry(roundId);
    expect(first.intervention).toMatchObject({
      outcome: "batch_processed",
      settledBets: 2,
      pendingBets: 1,
      actorId: operatorId,
      actorEmail: "operator@test.local",
      reason,
    });
    expect(first.round.status).toBe("resolved");
    expect(raceEvents).toEqual([]);

    const second = await retry(roundId);
    expect(second.intervention).toMatchObject({
      outcome: "settled",
      settledBets: 1,
      pendingBets: 0,
    });
    expect(second.round.status).toBe("settled");
    expect(raceEvents).toEqual([{ type: "settled", roundId }]);

    for (const winner of winners) {
      expect(await postgresWalletService.getBalance(db, winner.userId)).toBe(
        1000n - winner.stake + racePayout(winner.stake),
      );
      expect(await payoutCount(winner.betId)).toBe(1);
    }
    expect(await postgresWalletService.getBalance(db, loser.userId)).toBe(700n);
    await expectLedgerConsistent();
  });

  it("should_report_already_settled_without_paying_again_when_the_round_is_settled", async () => {
    const roundId = await round("races", "resolved", 120_000);
    const winner = await raceBet(roundId, WINNER);
    await retry(roundId, { settlementBatchSize: 10 });
    const before = await transactionCount();

    const again = await retry(roundId);

    expect(again.intervention).toMatchObject({
      outcome: "already_settled",
      settledBets: 0,
      pendingBets: 0,
    });
    expect(await transactionCount()).toBe(before);
    expect(await payoutCount(winner.betId)).toBe(1);
    expect((await interventions(roundId)).map((row) => row.outcome)).toEqual([
      "settled",
      "already_settled",
    ]);
    await expectLedgerConsistent();
  });

  it("should_report_locked_and_pay_nothing_when_another_transaction_holds_the_round", async () => {
    const roundId = await round("races", "resolved", 120_000);
    const winner = await raceBet(roundId, WINNER);
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let locked: () => void = () => {};
    const isLocked = new Promise<void>((resolve) => {
      locked = resolve;
    });
    const holder = db.transaction().execute(async (trx) => {
      await trx
        .selectFrom("game_rounds")
        .select("id")
        .where("id", "=", roundId)
        .forUpdate()
        .execute();
      locked();
      await gate;
    });
    await isLocked;

    try {
      const outcome = await retry(roundId);
      expect(outcome.intervention).toMatchObject({
        outcome: "locked",
        settledBets: 0,
        pendingBets: 1,
      });
      expect(outcome.round.status).toBe("resolved");
    } finally {
      release();
      await holder;
    }
    expect(await payoutCount(winner.betId)).toBe(0);
    expect(raceEvents).toEqual([]);
  });

  it("should_pay_each_prize_once_when_the_worker_and_an_operator_settle_at_once", async () => {
    const roundId = await round("races", "resolved", 120_000);
    const placed = [];
    for (let i = 0; i < 7; i++) placed.push(await raceBet(roundId, i % 2 ? LOSER : WINNER));
    // The worker's own clock, past the round's settlement instant.
    const workerNow = () => dbNow();
    const workerDeps = {
      wallet: postgresWalletService,
      events: createMemoryRaceEventBus(),
      config: { raceWindowMs: 60_000, raceDurationMs: RACE_DURATION_MS, raceIntermissionMs: 0 },
      settlementBatchSize: 2,
      canOpenRound: async () => false,
    };

    for (let i = 0; i < 10 && (await roundStatus(roundId)) !== "settled"; i++) {
      await Promise.all([advanceRaces(db, workerDeps, workerNow), retry(roundId), retry(roundId)]);
    }

    expect(await roundStatus(roundId)).toBe("settled");
    for (const { betId } of placed.filter((_, i) => i % 2 === 0)) {
      expect(await payoutCount(betId)).toBe(1);
    }
    for (const { betId } of placed.filter((_, i) => i % 2 === 1)) {
      expect(await payoutCount(betId)).toBe(0);
    }
    const outcomes = (await interventions(roundId)).map((row) => row.outcome);
    expect(outcomes.filter((outcome) => outcome === "settled").length).toBeLessThanOrEqual(1);
    await expectLedgerConsistent();
  });

  it("should_pay_by_the_crash_rules_and_publish_on_its_game_when_a_crash_round_is_retried", async () => {
    const roundId = await round("aviator", "resolved", 120_000);
    const flying = await bet(roundId, "aviator", {}, 100n);

    const outcome = await retry(roundId, { settlementBatchSize: 10 });

    expect(outcome.intervention.outcome).toBe("settled");
    expect(await postgresWalletService.getBalance(db, flying.userId)).toBe(
      900n + crashPayout(100n, MAX_MULTIPLIER_HUNDREDTHS),
    );
    expect(crashEvents).toEqual([{ game: "aviator", event: { type: "settled", roundId } }]);
    await expectLedgerConsistent();
  });

  it("should_keep_every_intervention_when_someone_tries_to_change_one", async () => {
    const roundId = await round("races", "resolved", 120_000);
    await raceBet(roundId, WINNER);
    await retry(roundId, { settlementBatchSize: 10 });

    await expect(
      sql`update settlement_interventions set reason = 'edited'`.execute(db),
    ).rejects.toThrow(/append-only/);
    await expect(sql`delete from settlement_interventions`.execute(db)).rejects.toThrow(
      /append-only/,
    );
    expect(await interventions(roundId)).toHaveLength(1);
  });

  it("should_answer_201_and_list_the_interventions_newest_first_when_staff_retry_over_http", async () => {
    // The staff guard (tested in routes.integration.test.ts) sets `request.auth`; here a hook
    // stands in for it, so the route, its validation and the detail run as in production.
    const app = Fastify();
    registerErrorHandlers(app);
    app.addHook("onRequest", async (request) => {
      request.auth = { id: operatorId, role: "operator" };
    });
    await app.register(settlementRetryRoutes, { prefix: BACKOFFICE_PREFIX, ...deps });
    await app.register(operationsRoutes, {
      prefix: BACKOFFICE_PREFIX,
      db,
      raceDurationMs: RACE_DURATION_MS,
    });
    try {
      const roundId = await round("races", "resolved", 120_000);
      for (const animal of [WINNER, LOSER, WINNER]) await raceBet(roundId, animal);
      const url = BACKOFFICE_PREFIX + backofficePaths.settlementRetries.replace(":id", roundId);
      const post = (payload: { reason: string }) => app.inject({ method: "POST", url, payload });

      const first = await post({ reason: `  ${reason}  ` });
      const second = await post({ reason: "Second batch after the first one" });

      expect(first.statusCode).toBe(201);
      expect(settlementRetryResponseSchema.parse(first.json())).toMatchObject({
        intervention: { reason, outcome: "batch_processed", settledBets: 2, pendingBets: 1 },
        round: { id: roundId, status: "resolved" },
      });
      expect(settlementRetryResponseSchema.parse(second.json()).round.status).toBe("settled");
      expect((await post({ reason: "Worker\u0000stopped" })).statusCode).toBe(400);
      const detail = await app.inject(
        BACKOFFICE_PREFIX + backofficePaths.round.replace(":id", roundId),
      );
      expect(backofficeRoundDetailSchema.parse(detail.json()).interventions).toMatchObject([
        { outcome: "settled", actorEmail: "operator@test.local", settledBets: 1, pendingBets: 0 },
        { outcome: "batch_processed", reason, actorId: operatorId },
      ]);
      await expectLedgerConsistent();
    } finally {
      await app.close();
    }
  });
});
