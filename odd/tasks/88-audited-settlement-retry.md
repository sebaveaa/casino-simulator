# Audited settlement retry for shared rounds

Related issue: [#88](https://github.com/sebaveaa/casino-simulator/issues/88). Builds on the backoffice of #87 (`docs/backoffice.md`).

## Objective

Let an `operator` or `admin` recover a shared round (Carreras, Guacharasaurio, Despegue) that already has a persisted result and is past its normal settlement deadline, by running one settlement batch with the worker's own code: same locks, same per-bet payout keys, payouts only through Wallet/Ledger, events published after the commit. Every attempt that reaches the round is recorded with actor, time, round, reason and outcome.

## Work units

- [x] T1. The worker exposes its batch settlement for one round (`settleRaceBatch`, `settleCrashBatch`) and reports whether it processed a batch, how many bets it settled and whether the round is now settled; the worker loop behaves as before.
- [x] T2. Migration `0013_settlement_interventions`: an append-only table of manual interventions (actor, PostgreSQL time, round, game, reason, outcome, settled bets, pending bets).
- [x] T3. `POST /admin/operations/rounds/:id/settlement-retries` for staff with a mandatory reason: 409 without money movement for a round that is not resolved or still within its deadline (PostgreSQL clock); otherwise one batch and the real outcome (`batch_processed`, `settled`, `already_settled`, `locked`), recorded in the same transaction. The round detail lists its interventions.
- [x] T4. Backoffice screen: "Reintentar liquidación" with a reason on an eligible round, the attempt's outcome and the round's intervention history.
- [ ] T5. `docs/backoffice.md` and README §6.

## Acceptance criteria

- An operator can retry an eligible round from the detail. A round not yet resolved, or still within its deadline, is rejected with no balance movement.
- When the worker and an operator settle at the same time, each prize is credited once and the round shows its real state.
- A later retry on a settled round reports that state without duplicate payouts.
- A round with more than one batch shows progress without being declared settled before it ends.
- Each intervention records who, why and the outcome. The API rejects players.

## Verification

- Integration tests with PostgreSQL (CI provides it; Docker was not available on the development machine): one per acceptance criterion, plus a ledger reconciliation (every transaction sums to zero, balances match entries, one payout per bet).
- `npm run lint`, `npm run typecheck`, and Vitest per workspace.
