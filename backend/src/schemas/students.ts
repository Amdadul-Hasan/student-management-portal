import type { Knex } from 'knex';
import { SECTIONS } from 'portal-shared';

export async function createStudentsTable(db: Knex): Promise<void> {
  if (!(await db.schema.hasTable('students'))) {
    await db.schema.createTable('students', (t) => {
      t.integer('id').primary();
      t.text('roll_number').notNullable().unique();
      t.text('name').notNullable();
      t.text('email');
      t.enu('section', [...SECTIONS]).notNullable();
    });
    return;
  }
  // Databases created before the email column existed: add it in place.
  if (!(await db.schema.hasColumn('students', 'email'))) {
    await db.schema.alterTable('students', (t) => {
      t.text('email');
    });
  }
}
