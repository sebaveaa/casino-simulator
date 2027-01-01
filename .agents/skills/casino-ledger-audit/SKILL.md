---
name: casino-ledger-audit
description: Verify Casino Cloud ledger, bet transaction, idempotency, and money invariants when editing or reviewing backend wallet, game, worker, or migration code.
---

# Casino Ledger Audit

Use this checklist whenever editing or reviewing `backend/wallet/`, `backend/games/`, `backend/worker/`, or `backend/db/migrations/`.

## Invariants Checklist

- **Wallet-only balance writes:** Games and workers never `UPDATE wallets` directly; every movement goes through the Wallet/Ledger module.
- **Double-entry, append-only ledger:** Every transaction has ≥2 `ledger_entries` summing to zero; corrections are new transactions. Never `UPDATE` or `DELETE` `transactions` or `ledger_entries`.
- **Single PostgreSQL transaction:** Debit, bet record, outcome resolution, and immediate credit run inside one `BEGIN … COMMIT` with the wallet row locked via `SELECT … FOR UPDATE`.
- **Idempotency:** Bet, deposit, and payout paths enforce `Idempotency-Key` (or deterministic payout keys like `payout:<user>:<bet>`). Retries return the original result without double charging or double paying.
- **Integer money:** Store amounts in minor units (`bigint`). Convert `bigint` columns to `BigInt` at a single boundary in the data layer and serialize amounts as strings in API responses.
- **Pure shared `resolve`:** Game resolution stays pure in `shared/src/games/` so the browser verifier runs identical code to the server.
- **PostgreSQL source of truth:** Losing Redis must never lose money or corrupt state; Redis holds only ephemeral cache/countdowns/pub-sub.

## Post-Test SQL Reconciliation

Run these against PostgreSQL after load tests or wallet changes (all must return zero rows / `0`):

```powershell
# Total system balance must be 0
docker compose exec -T postgres psql -U casino -d casino -c "select coalesce(sum(balance), 0) as total from wallets;"

# Unbalanced transactions
docker compose exec -T postgres psql -U casino -d casino -c "select transaction_id from ledger_entries group by transaction_id having sum(amount) <> 0;"

# Wallet balance drift vs ledger entries
docker compose exec -T postgres psql -U casino -d casino -c "select w.id from wallets w left join ledger_entries e on e.wallet_id = w.id group by w.id, w.balance having w.balance <> coalesce(sum(e.amount), 0);"

# Duplicate payouts
docker compose exec -T postgres psql -U casino -d casino -c "select bet_id from transactions where type = 'payout' and bet_id is not null group by bet_id having count(*) > 1;"
```

For race load tests, also run `load/reconcile.sql` as documented in `load/README.md`.
