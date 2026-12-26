import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DataSource, QueryRunner } from 'typeorm';
import type { Section } from 'portal-shared';
import { createDb } from '../../backend/src/db';
import { AddEnrollments1798117026257 } from '../../backend/src/migrations/1798117026257-AddEnrollments';
import { EnrollmentEntity, SectionEntity, StudentEntity } from '../../backend/src/schemas';
import { insertRow } from './helpers';

describe('AddEnrollments migration', () => {
  const migration = new AddEnrollments1798117026257();
  let db: DataSource;
  let runner: QueryRunner;
  let semesterId: number;
  let sections: SectionEntity[];

    beforeEach(async () => {
    db = await createDb(':memory:');
    runner = db.createQueryRunner();

    // createDb already ran every migration, so go back to the state before this one.
    await migration.down(runner);

    const [semester] = await runner.query('SELECT MIN(id) AS id FROM semesters');
    semesterId = semester.id;
    sections = await db.getRepository(SectionEntity).findBy({ semester_id: semesterId });
    expect(sections).toHaveLength(6);

    for (const [i, section] of sections.entries()) {
      // Raw insert, not insertStudent — this test needs students with no enrollment yet,
      // which is exactly the "before" state this migration's up() is supposed to fix.
      await insertRow(db, StudentEntity, { roll_number: `R${i}`, name: `Student R${i}`, section: section.name as Section });    }
  });

  afterEach(async () => {
    await runner.release();
    await db.destroy();
  });

  it('gives each student exactly one enrollment in their own section', async () => {
    await migration.up(runner);

    const rows: { expected: string; actual: string; semester_id: number }[] = await runner.query(`
      SELECT students.section AS expected, sections.name AS actual, enrollments.semester_id
      FROM students
      JOIN enrollments ON enrollments.student_id = students.id
      JOIN sections ON sections.id = enrollments.section_id
    `);

    expect(rows).toHaveLength(sections.length);
    expect(await db.getRepository(EnrollmentEntity).count()).toBe(sections.length);
    for (const row of rows) {
      expect(row.actual).toBe(row.expected);
      expect(row.semester_id).toBe(semesterId);
    }
  });

  it('rejects a second enrollment for the same student and semester', async () => {
    await migration.up(runner);

    const repo = db.getRepository(EnrollmentEntity);
    const [first] = await repo.find();
    const other = sections.find((s) => s.id !== first.section_id)!;

    await expect(
      repo.insert({ student_id: first.student_id, semester_id: first.semester_id, section_id: other.id }),
    ).rejects.toThrow(/UNIQUE/);
  });

  it('restores the original state on down()', async () => {
    const before = await runner.query('SELECT * FROM students ORDER BY id');

    await migration.up(runner);
    await migration.down(runner);

    expect(await runner.hasTable('enrollments')).toBe(false);
    expect(await runner.query('SELECT * FROM students ORDER BY id')).toEqual(before);
  });
});