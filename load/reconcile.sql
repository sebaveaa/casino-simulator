\set ON_ERROR_STOP on
\pset pager off

begin transaction isolation level repeatable read read only;

select count(*) as unbalanced_transactions
from (
  select t.id
  from transactions t left join ledger_entries e on e.transaction_id = t.id
  group by t.id having count(e.transaction_id) < 2 or sum(e.amount) <> 0
) as bad_transactions
\gset

select count(*) as wallet_drifts
from (
  select w.id from wallets w left join ledger_entries e on e.wallet_id = w.id
  group by w.id having w.balance <> coalesce(sum(e.amount), 0)
) as bad_wallets
\gset

select coalesce(sum(balance), 0) as system_balance from wallets
\gset

select count(*) as duplicate_payouts
from (
  select bet_id from transactions where type = 'payout' and bet_id is not null
  group by bet_id having count(*) > 1
) as bad_payouts
\gset

\echo Unbalanced transactions: :unbalanced_transactions | Wallet drifts: :wallet_drifts | System balance: :system_balance | Duplicate payouts: :duplicate_payouts
select :unbalanced_transactions = 0 and :wallet_drifts = 0
  and :system_balance = 0 and :duplicate_payouts = 0 as ledger_ok
\gset
\if :ledger_ok
\else
  do $$ begin raise exception 'Ledger reconciliation failed'; end $$;
\endif

\if :{?run_id}
  select count(*) as race_bets, count(distinct b.round_id) as race_rounds,
    count(*) filter (where b.status = 'settled' and r.status = 'settled') as race_settled_bets
  from bets b
  join users u on u.id = b.user_id
  join game_rounds r on r.id = b.round_id
  where b.game = 'races' and starts_with(u.email, 'load-races-' || :'run_id' || '-')
  \gset
  \echo Run :run_id | Race bets: :race_bets | Distinct rounds: :race_rounds | Settled bets: :race_settled_bets
  select :race_bets = :'players'::int and :race_rounds = 1
    and :race_settled_bets = :'players'::int as race_ok
  \gset
  \if :race_ok
  \else
    do $$ begin raise exception 'Expected every test player to settle a bet in one shared race'; end $$;
  \endif
\endif

commit;
