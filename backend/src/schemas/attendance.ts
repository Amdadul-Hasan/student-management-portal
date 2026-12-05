import type { Knex } from 'knex';

export async function createAttendanceTable(db: Knex): Promise<void> {
  if (await db.schema.hasTable('attendance')) return;
  await db.schema.createTable('attendance', (t) => {
    t.integer('id').primary();
    t.integer('session_id').notNullable().references('id').inTable('sessions');
    t.integer('student_id').notNullable().references('id').inTable('students');
    t.dateTime('marked_at').notNullable().defaultTo(db.fn.now());
    t.unique(['session_id', 'student_id']);
  });
}
