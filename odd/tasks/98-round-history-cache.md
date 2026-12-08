# #98 Round history cache in Valkey

Issue: [#98](https://github.com/sebaveaa/casino-simulator/issues/98)

Status: Implemented locally. Review pending.

Delivery: two stacked PRs. The first adds the cache module (T1), the second uses it for Crash and
races and documents it (T2–T4). Splitting after Crash instead would leave a first PR of about 520
lines, most of it tests.

## Objective

Add a small cache-aside layer in Valkey (Redis) for public, repeated reads that never move money: the
Crash round history and settled race rounds. The cache fails open, so PostgreSQL stays the source of
truth and a Valkey outage never fails a request.

## Work units

- [x] T1. Cache module (`backend/platform/cache.ts`): `getOrLoad(key, ttlSeconds, loader, options)`
  stores JSON with `SET … EX`, logs hit and miss at `debug`, and fails open with a `warn` when Valkey
  throws, times out or returns a value that no longer parses. `invalidate(key)` never throws. A
  pass-through `noCache` is the stub service.
- [x] T2. Crash history: `GET /games/crash/:game/rounds` reads one key per game holding the latest
  `CRASH_HISTORY_MAX_LIMIT` rounds (TTL 30 s) and slices it to `limit`. The worker deletes that key
  after committing a transition that changes the history (`impact` adds a round, `settled` changes
  its status), before publishing the event.
- [x] T3. Race rounds: `GET /races/rounds/:roundId` caches only `settled` rounds (TTL 1 h); any other
  status, or a missing round, is always read from PostgreSQL.
- [x] T4. Docs: README §6.1 "Qué se cachea", the Redis row of §6, §10 and `docs/architecture.md`.

## Acceptance criteria

- The second read of a history comes from Valkey, and the `debug` log says hit or miss with the key.
- After a round is settled, the next history read includes it.
- With Valkey down, histories still answer from PostgreSQL.
- Unit tests, and integration with real Redis when `TEST_REDIS_URL` is set.
- The README explains what is cached, the TTL, invalidation, benefits and limits.
- No balance, `myBet`, or in-flight bet ever enters the cache.

## Checks

- `npm run lint`, `npm run typecheck`.
- `cd backend && npx vitest run --maxWorkers=2` (also `shared/` and `frontend/`).
- With `docker compose up -d postgres redis` and migrations:
  `TEST_DATABASE_URL=… TEST_REDIS_URL=… npx vitest run --maxWorkers=1` in `backend/`.

## Verification evidence

- `npm run lint` and `npm run typecheck` passed in every workspace.
- Backend with PostgreSQL (port 5433) and Redis: 51 files, 425 tests passed, none skipped.
- Shared: 19 files, 286 tests passed. Frontend: 41 files, 450 tests passed.
- Without the worker's invalidation, both new `crash-cycle` integration tests failed (the history
  stayed empty); with it they pass.
- Local API against the Compose databases: two `GET /games/crash/dino-crash/rounds` logged
  `cache miss` and then `cache hit` for `cache:crash:rounds:dino-crash`. With the Redis container
  stopped, `GET /games/crash/aviator/rounds` answered 200 in 17 ms and logged two `warn` lines.
