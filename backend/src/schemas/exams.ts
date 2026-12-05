import type { Knex } from 'knex';

export async function createExamsTable(db: Knex): Promise<void> {
  if (await db.schema.hasTable('exams')) return;
  await db.schema.createTable('exams', (t) => {
    t.integer('id').primary();
    t.text('title').notNullable();
    // JSON text of Question[]
    t.text('questions').notNullable();
    t.text('share_token').notNullable().unique();
    t.dateTime('created_at').notNullable().defaultTo(db.fn.now());
  });
}
