import type { FastifyRequest, preHandlerAsyncHookHandler } from "fastify";
import { AppError } from "./errors";
import { withTimeout } from "./timeout";

/**
 * How long one Valkey command may take before the request skips the limit. Valkey answers in about
 * a millisecond inside the VPC; anything slower means it is in trouble, and the request must not
 * wait for it (README §6, §8).
 */
export const RATE_LIMIT_TIMEOUT_MS = 100;

/** Where the limiter counts; `redisRateLimitStore` in production, a double in tests. */
export type RateLimitStore = {
  /** Adds one to `key` and returns the new count; the key expires `ttlSeconds` after its first hit. */
  increment(key: string, ttlSeconds: number): Promise<number>;
};

/** The part of ioredis's `multi()` chain the store uses. */
type Transaction = {
  incr(key: string): Transaction;
  expire(key: string, seconds: number, mode: "NX"): Transaction;
  exec(): Promise<[Error | null, unknown][] | null>;
};

/**
 * `INCR` and `EXPIRE … NX` in one `MULTI`: one round trip under one timeout, and a key never
 * outlives its window even when an earlier hit failed to set the expiry (`NX` keeps the first one).
 */
export function redisRateLimitStore(redis: { multi(): Transaction }): RateLimitStore {
  return {
    async increment(key, ttlSeconds) {
      const results = await redis.multi().incr(key).expire(key, ttlSeconds, "NX").exec();
      if (!results) throw new Error("rate limit transaction was discarded");
      const failed = results.find(([error]) => error);
      if (failed?.[0]) throw failed[0];
      return Number(results[0]?.[1]);
    },
  };
}

/** At most `limit` requests per subject in each fixed window of `windowSeconds`. */
export type RateLimitRule = { name: string; limit: number; windowSeconds: number };

export type RateLimitResult = { allowed: boolean; retryAfterSeconds: number };

/** Counts one request. Rejects when the store fails or is slow; the hook then lets it through. */
export type RateLimiter = {
  hit(rule: RateLimitRule, subject: string): Promise<RateLimitResult>;
};

/** Allows everything: the stub service, for tests that do not exercise the limit. */
export const noRateLimit: RateLimiter = {
  hit: async () => ({ allowed: true, retryAfterSeconds: 0 }),
};

export type RedisRateLimiterOptions = {
  timeoutMs?: number;
  /** Milliseconds since the epoch; tests fix it. */
  now?: () => number;
};

/**
 * A fixed-window counter in Valkey (README §8). The key carries the window number, so every API
 * instance counts on the same key and a new window starts from zero; the expiry set on the first
 * hit removes the key once its window is over.
 */
export function createRedisRateLimiter(
  store: RateLimitStore,
  { timeoutMs = RATE_LIMIT_TIMEOUT_MS, now = Date.now }: RedisRateLimiterOptions = {},
): RateLimiter {
  return {
    async hit(rule, subject) {
      const windowMs = rule.windowSeconds * 1000;
      const at = now();
      const window = Math.floor(at / windowMs);
      const key = `ratelimit:${rule.name}:${subject}:${window}`;
      const count = await withTimeout(store.increment(key, rule.windowSeconds), timeoutMs);
      const retryAfterSeconds = Math.ceil(((window + 1) * windowMs - at) / 1000);
      return { allowed: count <= rule.limit, retryAfterSeconds };
    },
  };
}

/**
 * A `preHandler` that counts the request against `rule` for the subject `subjectOf` names. Over the
 * limit it answers 429 with `Retry-After` before the handler runs, so no money moves. It fails
 * open: when Valkey errors or is slow the request goes on and a warning is logged, because the
 * limit is ephemeral state that must never stop the casino (README §6).
 */
export function rateLimitHook(
  limiter: RateLimiter,
  rule: RateLimitRule,
  subjectOf: (request: FastifyRequest) => string,
): preHandlerAsyncHookHandler {
  return async (request, reply) => {
    // Outside the `try`: a missing subject (no authenticated user) is a bug, not a Valkey failure.
    const subject = subjectOf(request);
    let result: RateLimitResult;
    try {
      result = await limiter.hit(rule, subject);
    } catch (error) {
      request.log.warn(
        { rule: rule.name, err: error },
        "rate limit check failed, letting the request through",
      );
      return;
    }
    if (!result.allowed) {
      reply.header("Retry-After", String(result.retryAfterSeconds));
      throw new AppError("too_many_requests", "Too many requests, try again later");
    }
  };
}
