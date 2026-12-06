# #87 Backoffice for casino results and activity

Issue: [#87](https://github.com/sebaveaa/casino-simulator/issues/87)

Status: In progress.

## Objective

Give casino staff a read-only view of house results, daily activity, and operations that need attention in the existing SPA and API.

## Work units

- [ ] T1. Add the `operator` role and protect backoffice access for operators and admins. Keep public registration on `player` and document internal role assignment.
- [ ] T2. Add daily house results by game and in total, with Caracas day boundaries and a date selector.
- [ ] T3. Add paginated activity and detail views for bets, payouts, and simulated deposits, keyed to the date of each record or movement.
- [ ] T4. Show pending bets, overdue shared rounds with drill-down, and aging individual games as distinct groups.

## Acceptance criteria

- Staff can use the panel. Player requests return `403`, and unauthenticated requests return `401`.
- A stake of 100 and next-day payout of 180 produce a net result of −80 on the settlement day. Activity shows the debit and payout on their respective dates.
- Totals reconcile with per-game results, including zero payouts and additional Blackjack stakes. Deposits appear in activity and stay outside game results. API amounts remain integer strings.
- An operator can identify an overdue shared round, open its detail, and distinguish it from an aging individual game.

## Verification

- Run lint, typecheck, and tests. Run relevant PostgreSQL integration scenarios with the repository test database configuration.
- Verify the staff dashboard against the local API, including the date filter, activity detail, and overdue round detail.
