import type { HealthResponse } from "@casino/shared";
import cors from "@fastify/cors";
import Fastify, { type FastifyBaseLogger, type FastifyInstance } from "fastify";
import { createAuthGuard } from "../auth/guard";
import type { Db } from "../db/database";
import type { Config } from "./config";
import { registerErrorHandlers } from "./errors";
import { createRateLimits, type RateLimitSettings } from "./rate-limit-settings";
import { type ModuleRoutes, moduleRoutes, type RaceSettings } from "./routes";
import type { Services } from "./services";

export type HealthCheck = () => Promise<boolean>;

export type AppDeps = {
  config: Pick<Config, "appEnv" | "allowedOrigins"> &
    RaceSettings &
    RateLimitSettings &
    Partial<Pick<Config, "trustProxyHops">>;
  checks: {
    postgres: HealthCheck;
    redis: HealthCheck;
  };
  db: Db;
  services: Services;
  /** Module routes to register; defaults to `moduleRoutes`. Tests inject their own. */
  routes?: ModuleRoutes[];
  /** The logger to use, created by the caller; without one Fastify creates its own. */
  logger?: FastifyBaseLogger;
};

function loggerOptions(config: Pick<Config, "appEnv">) {
  return { level: config.appEnv === "development" ? "debug" : "info" };
}

/** A check that throws counts as failed. */
async function settle(check: HealthCheck): Promise<boolean> {
  try {
    return await check();
  } catch {
    return false;
  }
}

export async function buildApp({
  config,
  checks,
  db,
  services,
  routes = moduleRoutes,
  logger,
}: AppDeps): Promise<FastifyInstance> {
  // Behind CloudFront and the ALB the socket is the ALB; `request.ip` must be the player's address,
  // read that many hops from the right of `X-Forwarded-For` (README §8). 0 trusts no header. Hop 0
  // is the socket, hop 1 the rightmost entry of the header, and so on.
  const hops = config.trustProxyHops ?? 0;
  // With no hops, `false` also keeps Fastify from reading `X-Forwarded-Host` and `-Proto`.
  const trustProxy = hops > 0 ? (_address: string, hop: number) => hop < hops : false;
  const app: FastifyInstance = logger
    ? Fastify({ loggerInstance: logger, trustProxy })
    : Fastify({ logger: loggerOptions(config), trustProxy });

  registerErrorHandlers(app);
  await app.register(cors, { origin: config.allowedOrigins });

  app.get("/health", async (_request, reply) => {
    const [postgres, redis] = await Promise.all([settle(checks.postgres), settle(checks.redis)]);
    const healthy = postgres && redis;
    const body: HealthResponse = {
      status: healthy ? "ok" : "degraded",
      checks: { postgres, redis },
    };
    return reply.code(healthy ? 200 : 503).send(body);
  });

  const requireAuth = createAuthGuard(services.tokens);
  const rateLimit = createRateLimits(services.rateLimiter, config);
  for (const register of routes) {
    await register(app, {
      db,
      services,
      requireAuth,
      rateLimit,
      config: {
        raceDurationMs: config.raceDurationMs,
        raceIntermissionMs: config.raceIntermissionMs,
        raceMinStake: config.raceMinStake,
        raceMaxStake: config.raceMaxStake,
      },
    });
  }

  return app;
}
