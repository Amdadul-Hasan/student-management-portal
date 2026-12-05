import type { Knex } from 'knex';
import { SECTIONS } from 'portal-shared';

export async function createSessionsTable(db: Knex): Promise<void> {
  if (await db.schema.hasTable('sessions')) return;
  await db.schema.createTable('sessions', (t) => {
    t.integer('id').primary();
    t.enu('section', [...SECTIONS]).notNullable();
    t.integer('max_marks').notNullable();
    t.enu('status', ['active', 'closed']).notNullable().defaultTo('active');
    t.dateTime('started_at').notNullable().defaultTo(db.fn.now());
    t.dateTime('closed_at');
  });
}
