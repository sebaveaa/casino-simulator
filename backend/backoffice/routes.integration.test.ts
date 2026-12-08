import { randomUUID } from "node:crypto";
import { BACKOFFICE_PREFIX, backofficePaths, type Role } from "@casino/shared";
import pg from "pg";
import { expect, it } from "vitest";
import { createJwtTokenService } from "../auth/jwt-token-service";
import { createDatabase } from "../db/database";
import { buildApp } from "../platform/app";
import { postgresTypes } from "../platform/postgres";
import { stubServices } from "../platform/services";

it.skipIf(!process.env.TEST_DATABASE_URL)(
  "checks staff roles for every backoffice route",
  async () => {
    const db = createDatabase(
      new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, types: postgresTypes }),
    );
    const tokens = createJwtTokenService({ secret: "fixture-secret-for-backoffice-access" });
    const app = await buildApp({
      config: {
        appEnv: "production",
        allowedOrigins: [],
        raceDurationMs: 10_000,
        raceIntermissionMs: 8000,
        raceMinStake: 1n,
        raceMaxStake: 1000n,
      },
      checks: { postgres: async () => true, redis: async () => true },
      db,
      services: { ...stubServices, tokens },
    });
    const ids: string[] = [];

    async function createSession(role: Role) {
      const user = await db
        .insertInto("users")
        .values({
          email: `${randomUUID()}@test.local`,
          password_hash: "fixture",
          role,
        })
        .returning("id")
        .executeTakeFirstOrThrow();
      ids.push(user.id);
      const token = await tokens.sign({ id: user.id, role });
      return { id: user.id, headers: { authorization: `Bearer ${token}` } };
    }

    try {
      const [player, operator, admin] = await Promise.all([
        createSession("player"),
        createSession("operator"),
        createSession("admin"),
      ]);
      const { settlementRetries, ...readPaths } = backofficePaths;
      for (const path of Object.values(readPaths)) {
        const url = `${BACKOFFICE_PREFIX}${path.replace(":id", randomUUID())}`;
        expect((await app.inject({ url })).statusCode).toBe(401);
        expect((await app.inject({ url, headers: player.headers })).statusCode).toBe(403);
        for (const session of [operator, admin]) {
          const response = await app.inject({ url, headers: session.headers });
          expect(response.statusCode).toBe(path.includes(":id") ? 404 : 200);
          expect(response.headers["cache-control"]).toBe("no-store");
        }
      }
      // The settlement retry is a POST with a reason; an unknown round is a 404 for staff.
      const retryUrl = `${BACKOFFICE_PREFIX}${settlementRetries.replace(":id", randomUUID())}`;
      const retry = (headers?: Record<string, string>, reason = "Worker stopped mid-settlement") =>
        app.inject({ method: "POST", url: retryUrl, headers, payload: { reason } });
      expect((await retry()).statusCode).toBe(401);
      expect((await retry(player.headers)).statusCode).toBe(403);
      for (const session of [operator, admin]) {
        expect((await retry(session.headers)).statusCode).toBe(404);
        expect((await retry(session.headers, "  ")).statusCode).toBe(400);
      }
      await db.updateTable("users").set({ role: "player" }).where("id", "=", operator.id).execute();
      const revoked = await app.inject({
        url: `${BACKOFFICE_PREFIX}${backofficePaths.results}`,
        headers: operator.headers,
      });
      expect(revoked.statusCode).toBe(403);
    } finally {
      await app.close();
      if (ids.length) await db.deleteFrom("users").where("id", "in", ids).execute();
      await db.destroy();
    }
  },
);
