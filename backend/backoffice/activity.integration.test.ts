import { randomUUID } from "node:crypto";
import { backofficeActivityDetailSchema, backofficeActivityResponseSchema } from "@casino/shared";
import Fastify from "fastify";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase, type Db } from "../db/database";
import { registerErrorHandlers } from "../platform/errors";
import { postgresTypes } from "../platform/postgres";
import { activityRoutes } from "./activity";

describe.skipIf(!process.env.TEST_DATABASE_URL)("backoffice activity", () => {
  let db: Db;

  beforeAll(() => {
    db = createDatabase(
      new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, types: postgresTypes }),
    );
  });

  afterAll(async () => db.destroy());

  it("pages exact movements by Caracas date and opens their current bet details", async () => {
    const transaction = await db.startTransaction().execute();
    const app = Fastify();
    try {
      registerErrorHandlers(app);
      await app.register(activityRoutes, { db: transaction, prefix: "/admin" });

      const { id: userId } = await transaction
        .insertInto("users")
        .values({ email: `${randomUUID()}@test.local`, password_hash: "test" })
        .returning("id")
        .executeTakeFirstOrThrow();
      const { id: walletId } = await transaction
        .insertInto("wallets")
        .values({ user_id: userId, kind: "player" })
        .returning("id")
        .executeTakeFirstOrThrow();
      const accountIds = await transaction
        .selectFrom("wallets")
        .select(["id", "kind"])
        .where("kind", "in", ["house", "issuance"])
        .execute();
      const { id: seedPairId } = await transaction
        .insertInto("seed_pairs")
        .values({
          user_id: userId,
          server_seed: "seed",
          server_seed_hash: "hash",
          client_seed: "c",
        })
        .returning("id")
        .executeTakeFirstOrThrow();
      const { id: betId } = await transaction
        .insertInto("bets")
        .values({
          user_id: userId,
          game: "blackjack",
          round_id: null,
          seed_pair_id: seedPairId,
          nonce: 0,
          selection: {},
          stake: 200n,
          payout: 400n,
          status: "settled",
          created_at: "2020-02-11T03:59:59.999001Z",
          settled_at: new Date("2020-02-11T04:00:00Z"),
        })
        .returning("id")
        .executeTakeFirstOrThrow();

      async function movement(
        type: "bet" | "payout" | "deposit",
        amount: bigint,
        timestamp: string,
      ) {
        const counterparty = accountIds.find(
          ({ kind }) => kind === (type === "deposit" ? "issuance" : "house"),
        );
        if (!counterparty) throw new Error("System account missing");
        const { id } = await transaction
          .insertInto("transactions")
          .values({
            type,
            bet_id: type === "deposit" ? null : betId,
            idempotency_key: randomUUID(),
            created_at: timestamp,
          })
          .returning("id")
          .executeTakeFirstOrThrow();
        await transaction
          .insertInto("ledger_entries")
          .values([
            { transaction_id: id, wallet_id: walletId, amount },
            { transaction_id: id, wallet_id: counterparty.id, amount: -amount },
          ])
          .execute();
        return id;
      }

      const stake = await movement("bet", -100n, "2020-02-11T03:59:59.999001Z");
      const double = await movement("bet", -100n, "2020-02-11T03:59:59.999002Z");
      const payout = await movement("payout", 400n, "2020-02-11T04:00:00Z");
      const deposit = await movement("deposit", 500n, "2020-02-11T04:01:00Z");

      async function list(query: string) {
        const response = await app.inject(`/admin/activity?${query}`);
        expect(response.statusCode).toBe(200);
        return backofficeActivityResponseSchema.parse(response.json());
      }

      const page = await list("date=2020-02-10&limit=1");
      expect(page.items).toMatchObject([{ id: double, amount: "-100", userId, betId }]);
      expect(page.nextCursor).toBe(double);
      const nextPage = await list(`date=2020-02-10&limit=1&cursor=${page.nextCursor}`);
      expect(nextPage.items).toMatchObject([{ id: stake, amount: "-100" }]);
      expect(nextPage.nextCursor).toBeNull();
      expect((await list("date=2020-02-11")).items).toMatchObject([
        { id: deposit, type: "deposit", amount: "500", betId: null, game: null },
        { id: payout, type: "payout", amount: "400", betId },
      ]);

      const detail = await app.inject(`/admin/activity/${payout}`);
      expect(detail.statusCode).toBe(200);
      expect(backofficeActivityDetailSchema.parse(detail.json())).toMatchObject({
        id: payout,
        game: "blackjack",
        bet: { status: "settled", stake: "200", payout: "400" },
      });
      expect((await app.inject(`/admin/activity/${randomUUID()}`)).statusCode).toBe(404);
      expect((await app.inject("/admin/activity?limit=101")).statusCode).toBe(400);
    } finally {
      await app.close();
      await transaction.rollback().execute();
    }
  });
});
