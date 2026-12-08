import type { preHandlerAsyncHookHandler } from "fastify";
import { getAuth } from "../auth/guard";
import { type RateLimiter, rateLimitHook } from "./rate-limit";

/**
 * Default limits (README §8, §13). Both apply per fixed one-minute window.
 *
 * - Auth, per IP: 20 registrations and, separately, 20 logins. The limit caps a password-guessing
 *   script at 20 tries a minute per address, while a classroom sharing one public IP can still
 *   sign in together.
 * - Bets, per user across all games: 60, one a second on average. A person playing by hand stays
 *   well under it (a roulette spin or a race takes several seconds); a script hammering the bet
 *   endpoints does not.
 */
export const DEFAULT_RATE_LIMITS = { authPerMinute: 20, betsPerMinute: 60 } as const;

const WINDOW_SECONDS = 60;

export type RateLimitSettings = {
  rateLimitAuthPerMinute?: number;
  rateLimitBetsPerMinute?: number;
};

/** The `preHandler` each limited route adds. `bets` must come after `requireAuth()`. */
export type RateLimits = {
  register: preHandlerAsyncHookHandler;
  login: preHandlerAsyncHookHandler;
  bets: preHandlerAsyncHookHandler;
};

export function createRateLimits(
  limiter: RateLimiter,
  {
    rateLimitAuthPerMinute = DEFAULT_RATE_LIMITS.authPerMinute,
    rateLimitBetsPerMinute = DEFAULT_RATE_LIMITS.betsPerMinute,
  }: RateLimitSettings = {},
): RateLimits {
  const auth = (name: string) =>
    rateLimitHook(
      limiter,
      { name, limit: rateLimitAuthPerMinute, windowSeconds: WINDOW_SECONDS },
      (request) => request.ip,
    );
  return {
    register: auth("register"),
    login: auth("login"),
    bets: rateLimitHook(
      limiter,
      { name: "bets", limit: rateLimitBetsPerMinute, windowSeconds: WINDOW_SECONDS },
      (request) => getAuth(request).id,
    ),
  };
}
