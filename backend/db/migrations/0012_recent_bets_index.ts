import { type Kysely, sql } from "kysely";

// biome-ignore lint/suspicious/noExplicitAny: migrations are decoupled from the live schema types
type AnyDb = Kysely<any>;

export async function up(db: AnyDb): Promise<void> {
  await sql`create index bets_backoffice_created_at_idx on bets (created_at)`.execute(db);
}

export async function down(db: AnyDb): Promise<void> {
  await sql`drop index bets_backoffice_created_at_idx`.execute(db);
}
