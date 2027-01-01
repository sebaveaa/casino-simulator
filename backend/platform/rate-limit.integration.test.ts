import { randomUUID } from "node:crypto";
import { apiPaths } from "@casino/shared";
import type { FastifyInstance } from "fastify";
import { Redis } from "ioredis";
import { afterAll, describe, expect, it } from "vitest";
import type { Db } from "../db/database";
import { buildApp } from "./app";
import { createRedisRateLimiter, redisRateLimitStore } from "./rate-limit";
import { stubServices } from "./services";

const url = process.env.TEST_REDIS_URL;

const config = {
  appEnv: "production" as const,
  allowedOrigins: [],
  raceDurationMs: 10_000,
  raceIntermissionMs: 8000,
  raceMinStake: 1n,
  raceMaxStake: 1000n,
  rateLimitAuthPerMinute: 2,
  trustProxyHops: 1,
};
const checks = { postgres: async () => true, redis: async () => true };

// Two API instances, each with its own Redis connection, as two ECS tasks behind the ALB.
describe.skipIf(!url)("rate limit (Redis)", () => {
  const clients: Redis[] = [];
  const apps: FastifyInstance[] = [];

  afterAll(async () => {
    await Promise.all(apps.map((app) => app.close()));
    await Promise.all(clients.map((client) => client.quit().catch(() => undefined)));
  });

  async function instance() {
    const client = new Redis(url as string);
    clients.push(client);
    const app = await buildApp({
      config,
      checks,
      db: {} as Db,
      services: {
        ...stubServices,
        rateLimiter: createRedisRateLimiter(redisRateLimitStore(client)),
      },
    });
    apps.push(app);
    return app;
  }

  it("should_share_the_counter_when_two_instances_see_the_same_client", async () => {
    const [first, second] = [await instance(), await instance()];
    // A client address unique to this run, so other runs on the same Redis never interfere.
    const n = Number.parseInt(randomUUID().slice(0, 4), 16);
    const client = `198.51.${n >> 8}.${n & 0xff}`;
    const login = (app: FastifyInstance) =>
      app.inject({
        method: "POST",
        url: apiPaths.login,
        payload: { email: "a@test.local" },
        headers: { "x-forwarded-for": client },
      });

    const statuses = [
      (await login(first)).statusCode,
      (await login(second)).statusCode,
      (await login(first)).statusCode,
    ];

    expect(statuses).toEqual([400, 400, 429]);
    const [redis] = clients as [Redis];
    const [key, ...others] = await redis.keys(`ratelimit:login:${client}:*`);
    expect(key).toBeDefined();
    expect(others).toEqual([]);
    expect(await redis.ttl(key as string)).toBeGreaterThan(0);
  });
});
