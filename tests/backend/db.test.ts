import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DataSource } from 'typeorm';
import { createDb } from '../../backend/src/db';
import { insertRow } from './helpers';
import { LabEntity, MaterialEntity, SemesterEntity } from '../../backend/src/schemas';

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
  for (const t of ['students', 'sessions', 'attendance', 'exams', 'exam_submissions', 'semesters', 'sections', 'labs', 'materials', 'users', 'checkpoints', 'rubric_items', 'checkpoint_marks', 'checkpoint_comments', 'enrollments']) {
    expect(tables, `missing table ${t}`).toContain(t);
  }
});

it('turns foreign keys on and uses one connection for :memory:', async () => {
  const [row] = await db.query('PRAGMA foreign_keys');
  expect(row.foreign_keys).toBe(1);
  // a second query still sees the schema, so it hit the same in-memory database
  expect(await db.createQueryRunner().hasTable('students')).toBe(true);
});

describe('labs and materials', () => {
  async function addLab(semester_id: number, number = 1) {
    return insertRow(db, LabEntity, { semester_id, phase: 'Phase 1: Development Foundations', number, title: `Lab ${number}` });
  }

  it('accepts a material with no lab (general library)', async () => {
    const id = await insertRow(db, MaterialEntity, { lab_id: null, category: 'guide', title: 'Setup', url: 'https://example.com', position: 0 });
    const [row] = await db.query('SELECT lab_id FROM materials WHERE id = ?', [id]);
    expect(row.lab_id).toBeNull();
  });

  it('rejects a material with an unknown lab_id', async () => {
    await expect(
      insertRow(db, MaterialEntity, { lab_id: 9999, category: 'slides', title: 'X', url: 'https://example.com', position: 0 }),
    ).rejects.toThrow(/FOREIGN KEY/);
  });

  it('rejects two labs with the same semester and number', async () => {
    const semester = await insertRow(db, SemesterEntity, { term: 'Fall', year: 2099 });
    await addLab(semester, 3);
    await expect(addLab(semester, 3)).rejects.toThrow(/UNIQUE/);
  });

  it('rejects a lab in an unknown semester', async () => {
    await expect(addLab(9999)).rejects.toThrow(/FOREIGN KEY/);
  });
});
