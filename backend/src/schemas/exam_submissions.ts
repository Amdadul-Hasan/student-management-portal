import type { Knex } from 'knex';

export async function createExamSubmissionsTable(db: Knex): Promise<void> {
  if (await db.schema.hasTable('exam_submissions')) return;
  await db.schema.createTable('exam_submissions', (t) => {
    t.integer('id').primary();
    t.integer('exam_id').notNullable().references('id').inTable('exams');
    t.integer('student_id').notNullable().references('id').inTable('students');
    // JSON text of number[]
    t.text('answers').notNullable();
    t.specificType('score', 'REAL').notNullable();
    t.dateTime('submitted_at').notNullable().defaultTo(db.fn.now());
    t.unique(['exam_id', 'student_id']);
  });
}
