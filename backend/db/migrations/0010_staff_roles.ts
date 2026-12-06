import { type Kysely, sql } from "kysely";

// biome-ignore lint/suspicious/noExplicitAny: migrations are decoupled from the live schema types
type AnyDb = Kysely<any>;

export async function up(db: AnyDb): Promise<void> {
  await sql`
    alter table users drop constraint users_role_check,
      add constraint users_role_check check (role in ('player', 'operator', 'admin'))
  `.execute(db);
}

export async function down(db: AnyDb): Promise<void> {
  // Remove operator assignments explicitly before rolling this migration back.
  await sql`
    alter table users drop constraint users_role_check,
      add constraint users_role_check check (role in ('player', 'admin'))
  `.execute(db);
}
