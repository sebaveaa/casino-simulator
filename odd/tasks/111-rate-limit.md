# Rate limiting for registration, login and bets

Related issue: [#111](https://github.com/sebaveaa/casino-simulator/issues/111). README §8 lists rate limiting as planned; this task builds it.

## Objective

Limit registration and login per client IP and bet placement per user, with fixed-window counters in Valkey so every API instance shares them. Over the limit the API answers 429 with the error contract and `Retry-After`, before any money moves. When Valkey fails or is slow the request goes through and a warning is logged.

## Work units

- [x] T1. Fixed-window limiter in `backend/platform/rate-limit.ts` (`INCR` plus `EXPIRE` on the first hit, 100 ms timeout) and a reusable Fastify `preHandler` that answers 429 `too_many_requests` with `Retry-After` and fails open. New error code in the shared contract.
- [x] T2. Apply it: `POST /auth/register` and `POST /auth/login` by IP; roulette, race and Crash bets and Chicken Road and Blackjack starts by user. Limits and the trusted proxy hops come from the environment (`RATE_LIMIT_AUTH_PER_MINUTE`, `RATE_LIMIT_BETS_PER_MINUTE`, `TRUST_PROXY_HOPS`), and Terraform trusts the two hops of CloudFront and the ALB. README §6, §8 and §13, `docs/architecture.md`, `.env.example`, Docker Compose and the load test notes change with it.
- [x] T3. Frontend: a 429 shows «Demasiados intentos. Espera unos segundos.» on login, registration and the bet panels.

## Acceptance criteria

- Going over the limit returns 429 with `Retry-After` and moves no money.
- Two API instances share the counter.
- With Valkey down, requests keep working.
- The UI shows a Spanish message on a 429.
- README §8 and §13 are up to date, and `.env.example` lists the new variables.

## Verification

- Unit tests of the limiter with a Redis double: counting, expiry, 429, `Retry-After`, fail-open on errors and timeouts.
- Route tests with `app.inject`: the request after the login limit answers 429; a rate-limited bet never reaches the bet flow.
- Integration test with real Redis: two apps share one counter.
- `npm run lint`, `npm run typecheck`, and Vitest per workspace.
- Result: `npm run lint` and `npm run typecheck` passed; Vitest passed 286 shared, 254 backend (184 integration tests skipped without services) and 461 frontend tests. Docker was not available on the development machine, so `rate-limit.integration.test.ts` (two instances sharing a counter in real Redis) runs in CI, which provides PostgreSQL and Redis.
- A fresh-eyes review led to three fixes: `INCR` and `EXPIRE … NX` now go in one `MULTI` under one timeout, a rate-limited retry keeps its Idempotency-Key, and a test pins that cash-outs, steps and actions stay unlimited.
