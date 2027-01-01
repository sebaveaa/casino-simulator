import { errorResponseSchema } from "@casino/shared";
import Fastify, { type FastifyInstance } from "fastify";
import { afterEach, describe, expect, it, vi } from "vitest";
import { registerErrorHandlers } from "./errors";
import { createMemoryRateLimitStore } from "./memory-rate-limit-store";
import {
  createRedisRateLimiter,
  type RateLimiter,
  type RateLimitRule,
  type RateLimitStore,
  rateLimitHook,
  redisRateLimitStore,
} from "./rate-limit";

const rule: RateLimitRule = { name: "login", limit: 3, windowSeconds: 60 };
// 12.3 s into a 60 s window.
const NOW = 1_700_000_040_000 + 12_300;
const WINDOW = Math.floor(NOW / 60_000);

describe("createRedisRateLimiter", () => {
  it("should_allow_requests_up_to_the_limit_when_they_share_a_window", async () => {
    const limiter = createRedisRateLimiter(createMemoryRateLimitStore(), { now: () => NOW });

    const results = [];
    for (let i = 0; i < 4; i++) results.push(await limiter.hit(rule, "10.0.0.1"));

    expect(results.map((result) => result.allowed)).toEqual([true, true, true, false]);
  });

  it("should_count_each_subject_and_rule_apart_when_keys_differ", async () => {
    const store = createMemoryRateLimitStore();
    const limiter = createRedisRateLimiter(store, { now: () => NOW });

    for (let i = 0; i < 3; i++) await limiter.hit(rule, "10.0.0.1");

    expect((await limiter.hit(rule, "10.0.0.2")).allowed).toBe(true);
    expect((await limiter.hit({ ...rule, name: "register" }, "10.0.0.1")).allowed).toBe(true);
    expect(store.keys()).toContain(`ratelimit:login:10.0.0.1:${WINDOW}`);
  });

  it("should_start_a_new_count_when_the_window_changes", async () => {
    let now = NOW;
    const limiter = createRedisRateLimiter(createMemoryRateLimitStore(), { now: () => now });
    for (let i = 0; i < 4; i++) await limiter.hit(rule, "10.0.0.1");

    now += 60_000;

    expect((await limiter.hit(rule, "10.0.0.1")).allowed).toBe(true);
  });

  it("should_give_the_window_length_as_the_expiry_when_counting", async () => {
    const store = createMemoryRateLimitStore();
    const increment = vi.spyOn(store, "increment");
    const limiter = createRedisRateLimiter(store, { now: () => NOW });

    await limiter.hit(rule, "10.0.0.1");

    expect(increment).toHaveBeenCalledWith(`ratelimit:login:10.0.0.1:${WINDOW}`, 60);
  });

  it("should_report_the_seconds_left_in_the_window_when_the_limit_is_exceeded", async () => {
    const limiter = createRedisRateLimiter(createMemoryRateLimitStore(), { now: () => NOW });
    for (let i = 0; i < 3; i++) await limiter.hit(rule, "10.0.0.1");

    // 12.3 s into the window, 47.7 s remain: rounded up so a client never retries too early.
    expect(await limiter.hit(rule, "10.0.0.1")).toEqual({ allowed: false, retryAfterSeconds: 48 });
  });

  it("should_reject_when_the_store_fails", async () => {
    const store: RateLimitStore = {
      increment: async () => {
        throw new Error("connection lost");
      },
    };
    const limiter = createRedisRateLimiter(store, { now: () => NOW });

    await expect(limiter.hit(rule, "10.0.0.1")).rejects.toThrow("connection lost");
  });

  it("should_reject_when_the_store_is_slower_than_the_timeout", async () => {
    const store: RateLimitStore = { increment: () => new Promise(() => {}) };
    const limiter = createRedisRateLimiter(store, { now: () => NOW, timeoutMs: 5 });

    await expect(limiter.hit(rule, "10.0.0.1")).rejects.toThrow("timed out");
  });
});

describe("redisRateLimitStore", () => {
  type Results = [Error | null, unknown][] | null;
  function fakeRedis(results: Results) {
    const calls: unknown[][] = [];
    const chain = {
      incr: (...args: unknown[]) => (calls.push(["incr", ...args]), chain),
      expire: (...args: unknown[]) => (calls.push(["expire", ...args]), chain),
      exec: async () => results,
    };
    return { redis: { multi: () => chain }, calls };
  }

  it("should_count_and_set_the_expiry_in_one_transaction_when_incrementing", async () => {
    const { redis, calls } = fakeRedis([
      [null, 3],
      [null, 0],
    ]);

    const count = await redisRateLimitStore(redis).increment("k", 60);

    expect(count).toBe(3);
    // NX: only the first hit of a window sets the expiry, and every hit retries it if it failed.
    expect(calls).toEqual([
      ["incr", "k"],
      ["expire", "k", 60, "NX"],
    ]);
  });

  it("should_reject_when_a_command_in_the_transaction_fails", async () => {
    const { redis } = fakeRedis([
      [null, 1],
      [new Error("ERR syntax error"), null],
    ]);

    await expect(redisRateLimitStore(redis).increment("k", 60)).rejects.toThrow("syntax error");
  });

  it("should_reject_when_the_transaction_is_discarded", async () => {
    const { redis } = fakeRedis(null);

    await expect(redisRateLimitStore(redis).increment("k", 60)).rejects.toThrow("discarded");
  });
});

describe("rateLimitHook", () => {
  const apps: FastifyInstance[] = [];
  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  async function appWith(limiter: RateLimiter, warn = vi.fn()) {
    const app = Fastify();
    registerErrorHandlers(app);
    app.addHook("onRequest", async (request) => {
      request.log.warn = warn;
    });
    app.post(
      "/limited",
      { preHandler: rateLimitHook(limiter, rule, (request) => request.ip) },
      async () => ({ ok: true }),
    );
    apps.push(app);
    return app;
  }

  it("should_answer_429_with_retry_after_when_the_limit_is_exceeded", async () => {
    const limiter: RateLimiter = { hit: async () => ({ allowed: false, retryAfterSeconds: 48 }) };
    const app = await appWith(limiter);

    const response = await app.inject({ method: "POST", url: "/limited" });

    expect(response.statusCode).toBe(429);
    expect(response.headers["retry-after"]).toBe("48");
    const body = errorResponseSchema.parse(response.json());
    expect(body.error.code).toBe("too_many_requests");
  });

  it("should_let_the_request_through_when_under_the_limit", async () => {
    const limiter: RateLimiter = { hit: async () => ({ allowed: true, retryAfterSeconds: 0 }) };
    const app = await appWith(limiter);

    const response = await app.inject({ method: "POST", url: "/limited" });

    expect(response.statusCode).toBe(200);
    expect(response.headers["retry-after"]).toBeUndefined();
  });

  it("should_let_the_request_through_and_warn_when_the_limiter_fails", async () => {
    const limiter: RateLimiter = {
      hit: async () => {
        throw new Error("timed out after 100 ms");
      },
    };
    const warn = vi.fn();
    const app = await appWith(limiter, warn);

    const response = await app.inject({ method: "POST", url: "/limited" });

    expect(response.statusCode).toBe(200);
    expect(warn).toHaveBeenCalledWith(
      expect.objectContaining({ rule: "login" }),
      "rate limit check failed, letting the request through",
    );
  });
});
