# Local race load and backoffice monitoring

Related issue: [#87](https://github.com/sebaveaa/casino-simulator/issues/87). The race load scenario validates README §10 locally.

## Objective

Generate player activity through the running API and observe the effects in the staff dashboard. Capture real SSE delivery and check the ledger after load.

## Work units

- [x] T1. Show the five-minute count of accepted bets and the count of shared rounds waiting for settlement.
- [ ] T2. Run k6 against one shared race over SSE and reconcile the resulting ledger.

## Acceptance criteria

- The existing staff monitoring endpoint reports exact counters independently of the queue display limit. Reading the counters writes no data. The panel refreshes with the existing monitoring query.
- A bounded run creates or reuses test players, observes a shared race over SSE, and verifies accepted bets and settlement. Failed requests or missing SSE events fail the run.
- Document the local command and the ledger verification. Keep existing deployments untouched.

## Verification

- Run lint, typecheck, focused backoffice tests with PostgreSQL, and the workspace test suite.
- Rebuild Compose, verify the operations endpoint as staff, and run the k6 scenario against the local API and worker.
- T1: All eight backoffice integration tests passed against local PostgreSQL, all three backoffice UI tests passed, and all workspace typechecks passed. Local Compose rebuilt successfully and applied `0012_recent_bets_index`.

## Rollback boundaries

- T1. Revert the monitoring count contract, query and UI. The accompanying migration adds only the bet creation index for the recent count.
- T2. Revert the race k6 scenario, reconciliation script and load runbook changes. The scenario uses ordinary test accounts and leaves an auditable history in local PostgreSQL.
