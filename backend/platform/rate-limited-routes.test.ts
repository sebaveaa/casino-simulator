import { apiPaths, errorResponseSchema } from "@casino/shared";
import type { FastifyInstance, InjectOptions } from "fastify";
import { afterEach, describe, expect, it } from "vitest";
import { type AuthUser, InvalidTokenError, type TokenService } from "../auth/token-service";
import type { Db } from "../db/database";
import { type AppDeps, buildApp } from "./app";
import { createMemoryRateLimitStore } from "./memory-rate-limit-store";
import { createRedisRateLimiter, type RateLimiter, redisRateLimitStore } from "./rate-limit";
import { createRedisClient } from "./redis";
import { stubServices } from "./services";

// Which routes carry which limit. Every request here fails validation inside its handler, before
// any query, so no database is needed: the 429 comes from the preHandler, which runs first.

const baseConfig = {
  appEnv: "production" as const,
  allowedOrigins: [],
  raceDurationMs: 10_000,
  raceIntermissionMs: 8000,
  raceMinStake: 1n,
  raceMaxStake: 1000n,
};
const checks = { postgres: async () => true, redis: async () => true };
const userId = "11111111-1111-4111-8111-111111111111";
const otherUserId = "22222222-2222-4222-8222-222222222222";

const tokens: TokenService = {
  sign: async () => "token",
  verify: async (token): Promise<AuthUser> => {
    if (token !== userId && token !== otherUserId) throw new InvalidTokenError();
    return { id: token, role: "player" };
  },
};

const apps: FastifyInstance[] = [];
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

async function build(
  config: Partial<AppDeps["config"]> = {},
  rateLimiter: RateLimiter = createRedisRateLimiter(createMemoryRateLimitStore()),
) {
  const app = await buildApp({
    config: { ...baseConfig, ...config },
    checks,
    db: {} as Db,
    services: {
      ...stubServices,
      tokens,
      rateLimiter,
    },
  });
  apps.push(app);
  return app;
}

const badLogin = { email: "a@test.local" };

describe("auth rate limit", () => {
  it("should_answer_429_when_an_ip_makes_its_eleventh_login_in_a_minute", async () => {
    const app = await build({ rateLimitAuthPerMinute: 10 });

    const statuses = [];
    for (let i = 0; i < 11; i++) {
      const response = await app.inject({ method: "POST", url: apiPaths.login, payload: badLogin });
      statuses.push(response.statusCode);
    }

    expect(statuses.slice(0, 10)).toEqual(Array(10).fill(400));
    expect(statuses[10]).toBe(429);
  });

  it("should_answer_429_with_retry_after_when_registrations_exceed_the_limit", async () => {
    const app = await build({ rateLimitAuthPerMinute: 1 });
    const register = () =>
      app.inject({ method: "POST", url: apiPaths.register, payload: { email: "x" } });

    await register();
    const response = await register();

    expect(response.statusCode).toBe(429);
    expect(Number(response.headers["retry-after"])).toBeGreaterThan(0);
    expect(errorResponseSchema.parse(response.json()).error.code).toBe("too_many_requests");
  });

  it("should_count_the_client_cloudfront_reports_when_two_proxy_hops_are_trusted", async () => {
    const app = await build({ rateLimitAuthPerMinute: 1, trustProxyHops: 2 });
    // CloudFront appends the viewer address and the ALB appends CloudFront's; anything to the left
    // came from the client and can be forged.
    const login = (forwardedFor: string) =>
      app.inject({
        method: "POST",
        url: apiPaths.login,
        payload: badLogin,
        remoteAddress: "10.0.1.20",
        headers: { "x-forwarded-for": forwardedFor },
      });

    await login("1.1.1.1, 203.0.113.7, 130.176.0.1");
    const forged = await login("2.2.2.2, 203.0.113.7, 130.176.0.1");
    const otherClient = await login("203.0.113.8, 130.176.0.1");

    expect(forged.statusCode).toBe(429);
    expect(otherClient.statusCode).toBe(400);
  });

  it("should_ignore_x_forwarded_for_when_no_proxy_is_trusted", async () => {
    const app = await build({ rateLimitAuthPerMinute: 1 });
    const login = (forwardedFor: string) =>
      app.inject({
        method: "POST",
        url: apiPaths.login,
        payload: badLogin,
        headers: { "x-forwarded-for": forwardedFor },
      });

    await login("203.0.113.7");
    const response = await login("203.0.113.8");

    expect(response.statusCode).toBe(429);
  });
});

const betRoutes: [string, InjectOptions["url"]][] = [
  ["roulette bet", apiPaths.rouletteBets],
  ["race bet", apiPaths.raceBets],
  ["Crash bet", apiPaths.crashBets.replace(":game", "aviator")],
  ["Chicken Road start", apiPaths.chickenRoadGames],
  ["Blackjack start", apiPaths.blackjackHands],
];

describe("bet rate limit", () => {
  it.each(betRoutes)("should_answer_429_when_a_user_exceeds_the_limit_on_a_%s", async (_, url) => {
    const app = await build({ rateLimitBetsPerMinute: 1 });
    const place = (user: string) =>
      app.inject({
        method: "POST",
        url,
        headers: { authorization: `Bearer ${user}` },
        payload: {},
      });

    const first = await place(userId);
    const second = await place(userId);
    const otherUser = await place(otherUserId);

    expect(first.statusCode).not.toBe(429);
    expect(second.statusCode).toBe(429);
    expect(otherUser.statusCode).not.toBe(429);
  });

  it("should_share_one_budget_when_a_user_bets_on_different_games", async () => {
    const app = await build({ rateLimitBetsPerMinute: 1 });
    const place = (url: string) =>
      app.inject({
        method: "POST",
        url,
        headers: { authorization: `Bearer ${userId}` },
        payload: {},
      });

    await place(apiPaths.rouletteBets);
    const response = await place(apiPaths.raceBets);

    expect(response.statusCode).toBe(429);
  });

  it("should_never_limit_cash_outs_steps_or_actions_when_the_bet_budget_is_spent", async () => {
    const app = await build({ rateLimitBetsPerMinute: 1 });
    const send = (url: string) =>
      app.inject({
        method: "POST",
        url,
        headers: { authorization: `Bearer ${userId}` },
        payload: {},
      });
    await send(apiPaths.rouletteBets);

    const urls = [
      apiPaths.crashCashout.replace(":game", "aviator").replace(":betId", userId),
      apiPaths.chickenRoadSteps,
      apiPaths.chickenRoadCashout,
      apiPaths.blackjackActions,
    ];
    for (const url of urls) {
      for (let i = 0; i < 2; i++) expect((await send(url)).statusCode).not.toBe(429);
    }
  });

  it("should_answer_401_before_counting_when_the_token_is_missing", async () => {
    const app = await build({ rateLimitBetsPerMinute: 1 });

    const responses = [
      await app.inject({ method: "POST", url: apiPaths.rouletteBets, payload: {} }),
      await app.inject({ method: "POST", url: apiPaths.rouletteBets, payload: {} }),
    ];

    expect(responses.map((response) => response.statusCode)).toEqual([401, 401]);
  });
});

describe("rate limit with Valkey down", () => {
  it("should_let_requests_through_when_valkey_is_unreachable", async () => {
    // Nothing listens on port 1: the real client fails each command at once (no offline queue).
    const redis = createRedisClient({ redisUrl: "redis://127.0.0.1:1" }, () => {});
    try {
      const app = await build(
        { rateLimitAuthPerMinute: 1 },
        createRedisRateLimiter(redisRateLimitStore(redis)),
      );

      const statuses = [];
      for (let i = 0; i < 3; i++) {
        const response = await app.inject({
          method: "POST",
          url: apiPaths.login,
          payload: badLogin,
        });
        statuses.push(response.statusCode);
      }

      expect(statuses).toEqual([400, 400, 400]);
    } finally {
      redis.disconnect();
    }
  });
});
