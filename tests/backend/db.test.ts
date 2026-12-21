import { afterEach, beforeEach, expect, it } from 'vitest';
import type { DataSource } from 'typeorm';
import { createDb } from '../../backend/src/db';

let db: DataSource;
beforeEach(async () => {
  db = await createDb(':memory:');
});
afterEach(async () => {
  await db.destroy();
});

it('creates all expected tables', async () => {
  const rows: { name: string }[] = await db.query("SELECT name FROM sqlite_master WHERE type = 'table'");
  const tables = rows.map((r) => r.name);
  for (const t of ['students', 'sessions', 'attendance', 'exams', 'exam_submissions', 'semesters', 'checkpoints', 'rubric_items', 'checkpoint_marks', 'checkpoint_comments']) {
    expect(tables, `missing table ${t}`).toContain(t);
  }
});

it('turns foreign keys on and uses one connection for :memory:', async () => {
  const [row] = await db.query('PRAGMA foreign_keys');
  expect(row.foreign_keys).toBe(1);
  // a second query still sees the schema, so it hit the same in-memory database
  expect(await db.createQueryRunner().hasTable('students')).toBe(true);
});
