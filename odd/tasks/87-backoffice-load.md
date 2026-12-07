# Local race load and backoffice monitoring

Related issue: [#87](https://github.com/sebaveaa/casino-simulator/issues/87). The race load scenario validates README §10 locally.

## Objective

Generate player activity through the running API and observe the effects in the staff dashboard. Capture real SSE delivery and check the ledger after load.

## Work units

- [x] T1. Show the five-minute count of accepted bets and the count of shared rounds waiting for settlement.
- [x] T2. Run k6 against one shared race over SSE and reconcile the resulting ledger.

## Acceptance criteria

- The existing staff monitoring endpoint reports exact counters independently of the queue display limit. Reading the counters writes no data. The panel refreshes with the existing monitoring query.
- A bounded run creates or reuses test players, observes a shared race over SSE, and verifies accepted bets and settlement. Failed requests or missing SSE events fail the run.
- Document the local command and the ledger verification. Keep existing deployments untouched.

## Verification

- Run lint, typecheck, focused backoffice tests with PostgreSQL, and the workspace test suite.
- Rebuild Compose, verify the operations endpoint as staff, and run the k6 scenario against the local API and worker.
- T1: All eight backoffice integration tests passed against local PostgreSQL, all three backoffice UI tests passed, and all workspace typechecks passed. Local Compose rebuilt successfully and applied `0012_recent_bets_index`.
- T2: k6 1.1.0 with xk6-sse 0.1.11 ran `run -e PLAYERS=20 load/races-load.js` against Compose. All 60 checks passed, 20 bets were accepted and each player observed settlement over SSE. Bet latency p95 was 171.77 ms. The dashboard responded on port 5665 and exported the local HTML report.
- T2: `load/reconcile.sql` confirmed 20 settled bets in one race, zero unbalanced transactions, zero balance drift, zero system balance and zero duplicate payouts. A staff session observed 25 recent bets across the Race and Crash runs and the unsettled-round count fall from two to zero. The Crash smoke command `run -e PLAYERS=5 -e ROUNDS=1 load/crash-load.js` passed its thresholds with five accepted bets and five cash-out attempts. The sample accepted no cash-outs.
- Workspace suites passed with the thread pool (286 shared, 224 backend with integration services disabled, 449 frontend). The focused PostgreSQL run covered the backoffice integration scenarios separately.

## Rollback boundaries

- T1. Revert the monitoring count contract, query and UI. The accompanying migration adds only the bet creation index for the recent count.
- T2. Revert the race k6 scenario, reconciliation script and load runbook changes. The scenario uses ordinary test accounts and leaves an auditable history in local PostgreSQL.
