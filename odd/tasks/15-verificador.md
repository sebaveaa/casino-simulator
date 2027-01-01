# #15 Provably-fair verifier in the browser

Issue: [#15](https://github.com/sebaveaa/casino-simulator/issues/15)

Status: Implemented locally. Review pending.

## Objective

Let players check in their own browser that each result was fair (README §1 item 6, §5.3): reveal
the server seed of their seed pair, confirm its SHA-256 matches the hash published before the bets,
and recompute the result with the same pure functions from `shared/` that the server runs.

## Scope (updated against the current games)

The issue was written when the games were roulette and slots. Slots were dropped (#14), so the
verifier covers every game that exists today:

- **Per-player seed pair** (`HMAC-SHA256(server_seed, client_seed:nonce)`): roulette, Cruza la
  Calle (`chicken-road`) and Blackjack. The server seed is revealed by rotating the pair.
- **Per-round seed** (`HMAC-SHA256(server_seed, round_id)`): Carreras (`races`), Guacharasaurio
  (`dino-crash`) and Despegue (`aviator`). The server seed is revealed when the round resolves.

Frontend only, plus `ApiClient` methods. No backend or `shared/` contract changes: every value the
verifier needs is already public (the seed pair endpoints, the fairness blocks of each game, the
race round endpoint and the Crash round history).

## Delivery

Stacked pull requests, each around the 400-line review target:

1. Seed pair in the interface (T1–T2).
2. Verification logic (T3).
3. The `/verify` screen (T4–T5).
4. "Verificar" links from every fairness block, and documentation (T6–T7).

## Work units

- [x] T1. `ApiClient.setClientSeed` and `ApiClient.rotateSeedPair` over HTTP and in the mock. The
  mock draws roulette, Cruza la Calle and Blackjack from one seed pair, refuses to rotate (409)
  while a Cruza la Calle game or a Blackjack hand is in progress, and a rotation ends the
  Blackjack shoe, as the backend does.
- [x] T2. Seed pair panel on `/wallet`: shows the active hash, client seed and next nonce; changes
  the client seed; rotates and shows the revealed server seed; shows the 409 in Spanish. The
  browser remembers revealed pairs so the verifier can fill the server seed in.
- [x] T3. Pure verification functions, one per game: hash check with `hashServerSeed`, result
  recomputed with `roulette.resolve`, `chickenRoad.resolve`, `blackjack.resolve`, `resolveRace`
  and `resolveCrash`, compared with the recorded result. No API call.
- [x] T4. `/verify` screen: pick the game, paste the data, see the hash check, the recomputed result
  and whether it matches. Races and Crash need only the round id: the screen asks the API for the
  resolved round. Link in the navigation.
- [x] T5. The screen reads its fields from the URL, so a link can open it already filled in.
- [x] T6. A "Verificar" link in every fairness block (roulette, Cruza la Calle, Blackjack, races,
  Guacharasaurio, Despegue) that opens `/verify` with the data of that bet or round.
- [x] T7. README §5.3 and `docs/architecture.md` §5 describe the verifier and how to use it.

## Acceptance criteria

- The player pastes or opens a bet (`server_seed`, `client_seed`, `nonce`, and what the game
  needs) and the browser recomputes the result with the `resolve` from `shared/`.
- The screen checks that SHA-256 of the revealed `server_seed` matches the published hash.
- It shows whether the recomputed result matches the recorded one.
- It works for roulette, Cruza la Calle, Blackjack, races, Guacharasaurio and Despegue.
- For every game, the data the server produces in the `shared/` tests gives "coincide", and one
  changed byte in the seed gives "no coincide".
- The screen and the panel respect 360 px, `prefers-reduced-motion` and the tokens of `styles.css`.

## Checks

- `npm run lint`, `npm run typecheck`.
- `npx vitest run --maxWorkers=2` in `shared/` and `frontend/`.
- Manual: with the mock (`npm run dev -w frontend`), play a game, rotate the pair on `/wallet`,
  open "Verificar" and see "coincide".

## Verification evidence

- `npm ci`, `npm run lint` (371 files), `npm run typecheck` (all workspaces) and `npm run migrate`
  against a fresh PostgreSQL 17 exited 0.
- `shared/`: 19 files, 286 tests passed. `frontend/`: 49 files, 513 tests passed, including the
  per-game verification vectors, the seed pair panel, the `/verify` screen and the links.
  `backend/` with PostgreSQL 17 and Redis 7: 50 files, 407 tests passed, none skipped.
- `npm run build -w frontend` succeeded.
- The link tests play 12 Cruza la Calle games and 15 Blackjack hands from one shoe in the mock,
  rotate the pair, and verify every one of them as "match" from its "Verificar" link.

## Rollback boundaries

- T1–T2: remove `setClientSeed`, `rotateSeedPair` and `pages/fairness/`; the backend endpoints stay.
- T3–T5: remove `pages/verify/`, the `/verify` route, the header link and `getRaceRound`.
- T6: restore the fairness blocks' previous props; the verifier keeps working by hand.
