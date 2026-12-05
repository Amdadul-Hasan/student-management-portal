import { afterEach, beforeEach, expect, it } from 'vitest';
import type { Knex } from 'knex';
import { createDb } from '../../backend/src/db';

let db: Knex;
beforeEach(async () => {
  db = await createDb(':memory:');
});
afterEach(async () => {
  await db.destroy();
});

it('creates all expected tables', async () => {
  const rows = await db('sqlite_master').where({ type: 'table' }).select('name');
  const tables = rows.map((r) => r.name);
  for (const t of ['students', 'sessions', 'attendance', 'exams', 'exam_submissions']) {
    expect(tables, `missing table ${t}`).toContain(t);
  }
});

it('turns foreign keys on and uses one connection for :memory:', async () => {
  const [row] = await db.raw('PRAGMA foreign_keys');
  expect(row.foreign_keys).toBe(1);
  // a second query still sees the schema, so it hit the same in-memory database
  expect(await db.schema.hasTable('students')).toBe(true);
});
