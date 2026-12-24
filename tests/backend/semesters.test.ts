import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import 'reflect-metadata';
import type { DataSource } from 'typeorm';
import { createDb } from '../../backend/src/db';
import { ExamEntity, SemesterEntity, SessionEntity, StudentEntity } from '../../backend/src/schemas';
import { AddSemesters1797616335384 } from '../../backend/src/migrations/1797616335384-AddSemesters';
import { AddExamSemester1797776143074 } from '../../backend/src/migrations/1797776143074-AddExamSemester';
import { getActiveSemester, setActiveSemester } from '../../backend/src/util/semester';
import { insertRow } from './helpers';

let db: DataSource;
beforeEach(async () => {
  db = await createDb(':memory:');
});
afterEach(async () => {
  await db.destroy();
});

const activeRows = () => db.getRepository(SemesterEntity).findBy({ is_active: true });

describe('semesters', () => {
  it('has one active semester created by the migration', async () => {
    const active = await getActiveSemester(db);
    expect(active).not.toBeNull();
    expect(active!.is_active).toBe(true);
    expect(active!.is_archived).toBe(false);
  });

  it('making a second semester active leaves exactly one active', async () => {
    const secondId = await insertRow(db, SemesterEntity, { term: 'Spring', year: 2100 });
    await setActiveSemester(db, secondId);

    const active = await activeRows();
    expect(active).toHaveLength(1);
    expect(active[0].id).toBe(secondId);
  });

  it('throws for an unknown id and keeps the current active semester', async () => {
    const before = await getActiveSemester(db);
    await expect(setActiveSemester(db, 999)).rejects.toThrow(/not found/);
    expect((await getActiveSemester(db))!.id).toBe(before!.id);
  });

  it('fills defaults', async () => {
    const id = await insertRow(db, SemesterEntity, { term: 'Fall', year: 2100 });
    const row = await db.getRepository(SemesterEntity).findOneByOrFail({ id });
    expect(row.is_active).toBe(false);
    expect(row.is_archived).toBe(false);
    expect(row.created_at).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  });

  it('rejects a duplicate term and year', async () => {
    const existing = (await getActiveSemester(db))!;
    await expect(
      insertRow(db, SemesterEntity, { term: existing.term, year: existing.year }),
    ).rejects.toThrow(/UNIQUE/);
  });

  it('rejects an invalid term', async () => {
    await expect(
      insertRow(db, SemesterEntity, { term: 'Winter' as 'Fall', year: 2100 }),
    ).rejects.toThrow(/CHECK/);
  });

  it('migration down() then up() works', async () => {
    const runner = db.createQueryRunner();
    try {
      const migration = new AddSemesters1797616335384();
      // AddSections now depends on semesters, so remove it first as a full revert would.
      await runner.query('DROP TABLE IF EXISTS "sections"');
      await migration.down(runner);
      expect(await runner.hasTable('semesters')).toBe(false);

      await migration.up(runner);
      expect(await runner.hasTable('semesters')).toBe(true);
      expect(await activeRows()).toHaveLength(1);
    } finally {
      await runner.release();
    }
  });

  it('keeps existing students, sessions and exams when the migration runs', async () => {
    const runner = db.createQueryRunner();
    try {
      const addExamSemester = new AddExamSemester1797776143074();
      const addSemesters = new AddSemesters1797616335384();
      const active = (await getActiveSemester(db))!;
      // AddSections depends on semesters, so remove it first as a full revert would.
      await runner.query('DROP TABLE IF EXISTS "sections"');

      await insertRow(db, StudentEntity, { roll_number: '1', name: 'A', section: 'A1' });
      await insertRow(db, SessionEntity, { section: 'A1', max_marks: 10 });
      await insertRow(db, ExamEntity, { title: 't', questions: '[]', share_token: 'tok', semester_id: active.id });

      // exams references semesters, so remove that dependency before semesters can be dropped.
      await addExamSemester.down(runner);
      await addSemesters.down(runner);
      await addSemesters.up(runner);
      await addExamSemester.up(runner);

      expect(await db.getRepository(StudentEntity).count()).toBe(1);
      expect(await db.getRepository(SessionEntity).count()).toBe(1);
      expect(await db.getRepository(ExamEntity).count()).toBe(1);
      expect(await activeRows()).toHaveLength(1);
    } finally {
      await runner.release();
    }
  });
});