import { type Kysely, sql } from "kysely";

// Manual settlement retries on shared rounds (#88). Every attempt that reaches a round is kept with
// who made it, when (PostgreSQL clock), why and what it found. Rows are append-only, reusing the
// ledger's trigger function. `round_id` has no foreign key on purpose: the insert runs in the retry
// transaction and must never wait for a round row the worker holds `FOR UPDATE`; rounds are never
// deleted.

// biome-ignore lint/suspicious/noExplicitAny: migrations are decoupled from the live schema types
type AnyDb = Kysely<any>;

export async function up(db: AnyDb): Promise<void> {
  await sql`
    create table settlement_interventions (
      id uuid primary key default gen_random_uuid(),
      round_id uuid not null,
      game text not null check (game in ('races', 'dino-crash', 'aviator')),
      actor_id uuid not null references users (id),
      reason text not null check (char_length(reason) between 5 and 500),
      outcome text not null
        check (outcome in ('batch_processed', 'settled', 'already_settled', 'locked')),
      settled_bets integer not null check (settled_bets >= 0),
      pending_bets integer not null check (pending_bets >= 0),
      created_at timestamptz not null default now()
    )
  `.execute(db);
  await sql`
    create index settlement_interventions_round_idx
    on settlement_interventions (round_id, created_at desc, id desc)
  `.execute(db);
  await sql`
    create trigger settlement_interventions_append_only
    before update or delete on settlement_interventions
    for each row execute function ledger_reject_change()
  `.execute(db);
}

export async function down(db: AnyDb): Promise<void> {
  await sql`drop table settlement_interventions`.execute(db);
}
