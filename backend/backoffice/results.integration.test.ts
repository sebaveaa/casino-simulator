import { randomUUID } from "node:crypto";
import {
  BACKOFFICE_PREFIX,
  backofficePaths,
  backofficeResultsSchema,
  MAX_MONEY,
} from "@casino/shared";
import Fastify from "fastify";
import pg from "pg";
import { expect, it } from "vitest";
import { createDatabase } from "../db/database";
import { postgresTypes } from "../platform/postgres";
import { resultsRoutes } from "./results";

it.skipIf(!process.env.TEST_DATABASE_URL)(
  "reports exact house results on the Caracas settlement day",
  async () => {
    const db = createDatabase(
      new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, types: postgresTypes }),
    );
    const trx = await db.startTransaction().execute();
    const app = Fastify();
    app.register(resultsRoutes, { db: trx, prefix: BACKOFFICE_PREFIX });
    try {
      const user = await trx
        .insertInto("users")
        .values({ email: `${randomUUID()}@test.local`, password_hash: "fixture" })
        .returning("id")
        .executeTakeFirstOrThrow();
      const seed = await trx
        .insertInto("seed_pairs")
        .values({
          user_id: user.id,
          server_seed: "fixture",
          server_seed_hash: "fixture",
          client_seed: "fixture",
          revealed_at: null,
        })
        .returning("id")
        .executeTakeFirstOrThrow();
      const bet = {
        user_id: user.id,
        seed_pair_id: seed.id,
        round_id: null,
        selection: {},
        actions: null,
        result: {},
        status: "settled",
      } as const;

      await trx
        .insertInto("bets")
        .values([
          {
            ...bet,
            nonce: 0,
            game: "roulette",
            stake: 100n,
            payout: 180n,
            created_at: "2025-03-01T03:59:59Z",
            settled_at: new Date("2025-03-01T04:00:00Z"),
          },
          {
            ...bet,
            nonce: 1,
            game: "blackjack",
            // The game stores the original 450 plus the additional 450 charge in one bet.
            stake: 900n,
            payout: 0n,
            created_at: "2025-03-01T18:00:00Z",
            settled_at: new Date("2025-03-01T18:05:00Z"),
          },
          {
            ...bet,
            nonce: 2,
            game: "roulette",
            stake: 200n,
            payout: 100n,
            created_at: "2025-03-02T03:59:59Z",
            settled_at: new Date("2025-03-02T04:00:00Z"),
          },
          ...[3, 4].map((nonce) => ({
            ...bet,
            nonce,
            game: "slots" as const,
            stake: MAX_MONEY,
            payout: 0n,
            created_at: "2025-03-03T12:00:00Z",
            settled_at: new Date("2025-03-03T12:00:00Z"),
          })),
        ])
        .execute();

      async function getReport(date: string) {
        const res = await app.inject({
          url: `${BACKOFFICE_PREFIX}${backofficePaths.results}`,
          query: { date },
        });
        expect(res.statusCode).toBe(200);
        return backofficeResultsSchema.parse(res.json());
      }

      expect(await getReport("2025-02-28")).toEqual({
        date: "2025-02-28",
        total: { settledBets: 0, stake: "0", payout: "0", net: "0" },
        byGame: [],
        byHour: [],
      });
      expect(await getReport("2025-03-01")).toEqual({
        date: "2025-03-01",
        total: { settledBets: 2, stake: "1000", payout: "180", net: "820" },
        byGame: [
          { game: "blackjack", settledBets: 1, stake: "900", payout: "0", net: "900" },
          { game: "roulette", settledBets: 1, stake: "100", payout: "180", net: "-80" },
        ],
        byHour: [
          { hour: 0, net: "-80" },
          { hour: 14, net: "900" },
        ],
      });
      expect((await getReport("2025-03-02")).total).toEqual({
        settledBets: 1,
        stake: "200",
        payout: "100",
        net: "100",
      });
      const sum = (2n * MAX_MONEY).toString();
      const totals = { settledBets: 2, stake: sum, payout: "0", net: sum };
      expect(await getReport("2025-03-03")).toEqual({
        date: "2025-03-03",
        total: totals,
        byGame: [{ game: "slots", ...totals }],
        byHour: [{ hour: 8, net: sum }],
      });
    } finally {
      await app.close();
      await trx.rollback().execute();
      await db.destroy();
    }
  },
);
