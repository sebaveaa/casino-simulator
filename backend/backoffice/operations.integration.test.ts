import { randomUUID } from "node:crypto";
import {
  BACKOFFICE_PREFIX,
  backofficeOperationsResponseSchema,
  backofficePaths,
  backofficeRoundDetailSchema,
} from "@casino/shared";
import Fastify from "fastify";
import { Migrator } from "kysely/migration";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase, type Db } from "../db/database";
import { migrations } from "../db/migrations";
import type { NewBet, NewGameRound } from "../db/schema";
import { databaseNow } from "../games/chicken-road/view";
import { registerErrorHandlers } from "../platform/errors";
import { postgresTypes } from "../platform/postgres";
import { operationsRoutes } from "./operations";

describe.skipIf(!process.env.TEST_DATABASE_URL)("backoffice operations", () => {
  const schema = `backoffice_operations_${randomUUID().replaceAll("-", "")}`;
  const app = Fastify();
  let adminPool: pg.Pool;
  let db: Db;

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
    registerErrorHandlers(app);
    await app.register(operationsRoutes, { prefix: BACKOFFICE_PREFIX, db, raceDurationMs: 20_000 });
  });

  afterAll(async () => {
    await app.close();
    await db?.destroy();
    await adminPool?.query(`drop schema if exists ${schema} cascade`);
    await adminPool?.end();
  });

  const pathFor = (path: string) => BACKOFFICE_PREFIX + path;

  it("separates overdue shared rounds, pending bets, and individual games past their last action", async () => {
    const now = await databaseNow(db);
    const before = (ms: number) => new Date(now.getTime() - ms);
    const player = await db
      .insertInto("users")
      .values({ email: "player@test.local", password_hash: "fixture" })
      .returning("id")
      .executeTakeFirstOrThrow();
    const seed = await db
      .insertInto("seed_pairs")
      .values({
        user_id: player.id,
        server_seed: "fixture-seed",
        server_seed_hash: "fixture-hash",
        client_seed: "client-seed",
        revealed_at: null,
      })
      .returning("id")
      .executeTakeFirstOrThrow();
    const round = async (game: string, status: NewGameRound["status"], closesAt: Date) =>
      db
        .insertInto("game_rounds")
        .values({
          game,
          status,
          closes_at: closesAt,
          opens_at: new Date(closesAt.getTime() - 30_000),
          server_seed: "fixture-seed",
          server_seed_hash: "fixture-hash",
          result: null,
          resolved_at: status === "resolved" ? before(2000) : null,
          settled_at: null,
        })
        .returning("id")
        .executeTakeFirstOrThrow();
    const racing = await round("races", "resolved", before(3000));
    const flying = await round("aviator", "closed", before(1000));
    const overdue = await round("dino-crash", "closed", before(120_000));
    const bet = (fields: Partial<NewBet>) =>
      db
        .insertInto("bets")
        .values({
          user_id: player.id,
          game: "dino-crash",
          stake: 9007199254740993n,
          selection: {},
          actions: null,
          result: null,
          round_id: overdue.id,
          seed_pair_id: null,
          nonce: null,
          status: "pending",
          settled_at: null,
          ...fields,
        })
        .returning("id")
        .executeTakeFirstOrThrow();
    const pending = await bet({});
    const individual = {
      round_id: null,
      seed_pair_id: seed.id,
      status: "in_progress",
      created_at: before(900_000),
    } as const;
    const aging = await bet({ ...individual, game: "blackjack", nonce: 1 });
    await bet({
      ...individual,
      game: "chicken-road",
      nonce: 2,
      actions: JSON.stringify([{ lane: 1, at: before(1000).toISOString() }]),
    });

    const response = await app.inject(pathFor(backofficePaths.operations));
    expect(response.statusCode).toBe(200);
    const body = backofficeOperationsResponseSchema.parse(response.json());
    expect(body.acceptedBetsLastFiveMinutes).toBe(1);
    expect(body.roundsAwaitingSettlement).toBe(3);
    expect(body.pendingBets).toMatchObject([{ id: pending.id, stake: "9007199254740993" }]);
    expect(body.overdueRounds).toMatchObject([{ id: overdue.id, overdue: true }]);
    expect(body.agingIndividualGames).toMatchObject([
      { id: aging.id, lastActivityAt: individual.created_at.toISOString() },
    ]);

    const detail = async (id: string) =>
      backofficeRoundDetailSchema.parse(
        (await app.inject(pathFor(backofficePaths.round.replace(":id", id)))).json(),
      );
    expect(await detail(overdue.id)).toMatchObject({
      round: { id: overdue.id, status: "closed", expectedNextAt: null, overdue: true },
      bets: [{ id: pending.id, stake: "9007199254740993", payout: null }],
    });
    expect((await detail(racing.id)).round.overdue).toBe(false);
    expect((await detail(flying.id)).round).toMatchObject({ overdue: false, expectedNextAt: null });
  });

  it("returns 400 for malformed IDs and 404 for an absent round", async () => {
    const response = (id: string) => app.inject(pathFor(backofficePaths.round.replace(":id", id)));
    expect((await response("bad-id")).statusCode).toBe(400);
    expect((await response(randomUUID())).statusCode).toBe(404);
  });
});
