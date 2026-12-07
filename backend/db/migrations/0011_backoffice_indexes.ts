import { type Kysely, sql } from "kysely";

// biome-ignore lint/suspicious/noExplicitAny: migrations are decoupled from the live schema types
type AnyDb = Kysely<any>;

export async function up(db: AnyDb): Promise<void> {
  await sql`create index bets_settled_at_idx on bets (settled_at) where status = 'settled'`.execute(
    db,
  );
  await sql`
    create index transactions_backoffice_day_idx on transactions (created_at desc, id desc)
    where type in ('bet', 'payout', 'deposit')
  `.execute(db);
  await sql`
    create index bets_backoffice_unsettled_idx on bets (created_at, id) where status <> 'settled'
  `.execute(db);
}

export async function down(db: AnyDb): Promise<void> {
  await sql`drop index bets_backoffice_unsettled_idx`.execute(db);
  await sql`drop index transactions_backoffice_day_idx`.execute(db);
  await sql`drop index bets_settled_at_idx`.execute(db);
}
