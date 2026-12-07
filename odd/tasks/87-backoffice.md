# #87 Backoffice for casino results and activity

Issue: [#87](https://github.com/sebaveaa/casino-simulator/issues/87)

Status: Implemented locally. Review pending.

## Objective

Give casino staff a read-only view of house results, daily activity, and operations that need attention in the existing SPA and API.

## Work units

- [x] T1. Add the `operator` role and protect backoffice access for operators and admins. Keep public registration on `player` and document internal role assignment.
- [x] T2. Add daily house results by game and in total, with Caracas day boundaries and a date selector.
- [x] T3. Add paginated activity and detail views for bets, payouts, and simulated deposits, keyed to the date of each record or movement.
- [x] T4. Show pending bets, overdue shared rounds with drill-down, and aging individual games as distinct groups.
- [x] T5. Chart daily stakes and payouts, and show each game's signed net using the selected Caracas date.

## Acceptance criteria

- Staff can use the panel. Player requests return `403`, and unauthenticated requests return `401`.
- A stake of 100 and next-day payout of 180 produce a net result of −80 on the settlement day. Activity shows the debit and payout on their respective dates.
- Totals reconcile with per-game results, including zero payouts and additional Blackjack stakes. Deposits appear in activity and stay outside game results. API amounts remain integer strings.
- An operator can identify an overdue shared round, open its detail, and distinguish it from an aging individual game.
- The dashboard compares stakes and payouts and plots gains and losses around zero on a shared scale. Exact amounts remain available and dates with no settled bets show the existing empty state.

## Verification

- Run lint, typecheck, and tests. Run relevant PostgreSQL integration scenarios with the repository test database configuration.
- Verify the staff dashboard against the local API, including the date filter, activity detail, and overdue round detail.

## Verification evidence

- `npm run typecheck` passed in all workspaces. `biome check backend frontend shared load` passed. The root lint command also scans existing untracked `.claude` worktrees in this checkout.
- `npm test -w backend -- backoffice --pool=threads` passed all eight tests against migrated local PostgreSQL 18. These cover staff authorization and revocation, date boundaries, exact amounts, activity pagination and monitoring states.
- `npm test -w frontend -- --pool=threads --configLoader native` passed all 449 tests, including the staff guard, date selector, and movement and round details through the SPA router. Shared passed all 286 tests.
- The local PostgreSQL backend run passed 374 tests with `worker/race-cycle.integration.test.ts` excluded. Three timeouts in that suite also reproduced on the baseline `main` checkout. Six Redis-dependent tests were skipped.
- T5: `npm run typecheck` passed in all workspaces, and `npm test -w frontend -- BackofficePage --pool=threads --configLoader native` passed all four dashboard tests. The rebuilt Compose frontend returned `200` for `/admin` and served the chart bundle while the API health endpoint reported `ok`.

## Rollback boundaries

- T1: remove the staff route scope and the `operator` auth role. Reassign operator accounts before rolling back `0010_staff_roles`.
- T2: remove the results endpoint, contract and page. The settlement-date index in `0011_backoffice_indexes` serves that endpoint.
- T3: remove the activity endpoints, contract and views. The transaction-date index serves the activity list.
- T4: remove the operations endpoints, contract and views. The unsettled-bet index serves the monitoring list.
- T5: remove `ResultsCharts.tsx`, its dashboard placement and chart styles. The results endpoint and exact-value table already support the same Caracas-date report.
