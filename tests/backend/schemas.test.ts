import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import type { Section } from 'portal-shared';
import { createDb, migrations } from '../../backend/src/db';
import { AddSections1797701422193 } from '../../backend/src/migrations/1797701422193-AddSections';
import { AssignmentEntity, entities, ExamEntity, SectionEntity, SemesterEntity, SessionEntity, StudentEntity } from '../../backend/src/schemas';
import { insertRow } from './helpers';

let db: DataSource;
beforeEach(async () => {
  db = await createDb(':memory:');
});
afterEach(async () => {
  await db.destroy();
});

const firstSemesterId = async (): Promise<number> => {
  const rows: { id: number }[] = await db.query('SELECT id FROM semesters ORDER BY id LIMIT 1');
  return rows[0].id;
};

describe('migrations', () => {
  it('is idempotent and keeps existing rows', async () => {
    await insertRow(db, StudentEntity, { roll_number: '1', name: 'A', section: 'A1' });
    await db.runMigrations();
    await db.runMigrations();
    expect(await db.getRepository(StudentEntity).count()).toBe(1);
  });

  it('creates six sections for the TERM-01 semester', async () => {
    const semesterId = await firstSemesterId();
    const sections = await db.getRepository(SectionEntity).findBy({ semester_id: semesterId });
    expect(sections).toHaveLength(6);
    expect(sections.map((s) => s.name).sort()).toEqual(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
    expect(await db.getRepository(SemesterEntity).count()).toBe(1);
  });

  it('rejects a duplicate section name in one semester but allows it in another', async () => {
    const semesterId = await firstSemesterId();
    await expect(insertRow(db, SectionEntity, { semester_id: semesterId, name: 'A1' })).rejects.toThrow(/UNIQUE/);

    const secondId = await insertRow(db, SemesterEntity, { term: 'Spring', year: 2100 });
    const id = await insertRow(db, SectionEntity, { semester_id: secondId, name: 'A1' });
    expect(id).toBeGreaterThan(0);
  });

  it('migration down() then up() works and keeps existing students and sessions', async () => {
    await insertRow(db, StudentEntity, { roll_number: '1', name: 'A', section: 'A1' });
    await insertRow(db, SessionEntity, { section: 'A1', max_marks: 10 });

    const runner = db.createQueryRunner();
    try {
      const migration = new AddSections1797701422193();
      await migration.down(runner);
      expect(await runner.hasTable('sections')).toBe(false);

      await migration.up(runner);
      expect(await runner.hasTable('sections')).toBe(true);
      expect(await db.getRepository(SectionEntity).count()).toBe(6);
      expect(await db.getRepository(StudentEntity).count()).toBe(1);
      expect(await db.getRepository(SessionEntity).count()).toBe(1);
    } finally {
      await runner.release();
    }
  });

  it('migration up() fails loudly when no semester exists', async () => {
    const runner = db.createQueryRunner();
    try {
      const migration = new AddSections1797701422193();
      await migration.down(runner);
      await db.query('DELETE FROM "semesters"');

      await expect(migration.up(runner)).rejects.toThrow(/no semester found/);
      expect(await runner.hasTable('sections')).toBe(true);
      const rows: { count: number }[] = await db.query('SELECT COUNT(*) AS count FROM "sections"');
      expect(rows[0].count).toBe(0);
    } finally {
      await runner.release();
    }
  });

  it('runs on a database created by the old knex schema code and adds the email column', async () => {
    const old = new DataSource({ type: 'better-sqlite3', database: ':memory:', entities, migrations });
    await old.initialize();
    try {
      // The five tables as the old createSchema() left them, students without email.
      await old.query(`create table students (id integer, roll_number text not null, name text not null, section text not null, primary key (id))`);
      await old.query(`create unique index students_roll_number_unique on students (roll_number)`);
      await old.query(`create table sessions (id integer, section text not null, max_marks integer not null, status text not null default 'active', started_at datetime not null default CURRENT_TIMESTAMP, closed_at datetime, primary key (id))`);
      await old.query(`create table attendance (id integer, session_id integer not null, student_id integer not null, marked_at datetime not null default CURRENT_TIMESTAMP, foreign key (session_id) references sessions (id), foreign key (student_id) references students (id), primary key (id))`);
      await old.query(`create table exams (id integer, title text not null, questions text not null, share_token text not null, created_at datetime not null default CURRENT_TIMESTAMP, primary key (id))`);
      await old.query(`create table exam_submissions (id integer, exam_id integer not null, student_id integer not null, answers text not null, score REAL not null, submitted_at datetime not null default CURRENT_TIMESTAMP, foreign key (exam_id) references exams (id), foreign key (student_id) references students (id), primary key (id))`);
      await old.query(`insert into students (roll_number, name, section) values ('1', 'A', 'A1')`);

      await old.runMigrations();

      expect(await old.getRepository(StudentEntity).findOneByOrFail({ roll_number: '1' })).toMatchObject({ name: 'A', email: null });
    } finally {
      await old.destroy();
    }
  });

  it('enforces the section CHECK on students and sessions', async () => {
    await expect(insertRow(db, StudentEntity, { roll_number: '1', name: 'A', section: 'Z9' as Section })).rejects.toThrow(/CHECK/);
    await expect(insertRow(db, SessionEntity, { section: 'Z9' as Section, max_marks: 10 })).rejects.toThrow(/CHECK/);
  });

  it('enforces the session status CHECK and defaults it to active', async () => {
    await expect(insertRow(db, SessionEntity, { section: 'A1', max_marks: 10, status: 'paused' as 'active' })).rejects.toThrow(/CHECK/);
    const id = await insertRow(db, SessionEntity, { section: 'A1', max_marks: 10 });
    expect((await db.getRepository(SessionEntity).findOneByOrFail({ id })).status).toBe('active');
  });

  it('enforces UNIQUE roll_number', async () => {
    await insertRow(db, StudentEntity, { roll_number: '1', name: 'A', section: 'A1' });
    await expect(insertRow(db, StudentEntity, { roll_number: '1', name: 'B', section: 'B1' })).rejects.toThrow(/UNIQUE/);
  });

  it('enforces UNIQUE exam share_token, attendance pair and submission pair', async () => {
    await insertRow(db, ExamEntity, { title: 't', questions: '[]', share_token: 'tok' });
    await expect(insertRow(db, ExamEntity, { title: 'u', questions: '[]', share_token: 'tok' })).rejects.toThrow(/UNIQUE/);

    const studentId = await insertRow(db, StudentEntity, { roll_number: '1', name: 'A', section: 'A1' });
    const sessionId = await insertRow(db, SessionEntity, { section: 'A1', max_marks: 10 });
    await db.query('INSERT INTO attendance (session_id, student_id) VALUES (?, ?)', [sessionId, studentId]);
    await expect(
      db.query('INSERT INTO attendance (session_id, student_id) VALUES (?, ?)', [sessionId, studentId]),
    ).rejects.toThrow(/UNIQUE/);

    const exam = await db.getRepository(ExamEntity).findOneByOrFail({});
    const insertSubmission = () =>
      db.query('INSERT INTO exam_submissions (exam_id, student_id, answers, score) VALUES (?, ?, ?, ?)', [exam.id, studentId, '[]', 0]);
    await insertSubmission();
    await expect(insertSubmission()).rejects.toThrow(/UNIQUE/);
  });

  it('enforces foreign keys', async () => {
    await expect(db.query('INSERT INTO attendance (session_id, student_id) VALUES (99, 99)')).rejects.toThrow(/FOREIGN KEY/);
    await expect(
      db.query(`INSERT INTO exam_submissions (exam_id, student_id, answers, score) VALUES (99, 99, '[]', 0)`),
    ).rejects.toThrow(/FOREIGN KEY/);

    const studentId = await insertRow(db, StudentEntity, { roll_number: '1', name: 'A', section: 'A1' });
    const sessionId = await insertRow(db, SessionEntity, { section: 'A1', max_marks: 10 });
    await db.query('INSERT INTO attendance (session_id, student_id) VALUES (?, ?)', [sessionId, studentId]);
    await expect(db.getRepository(StudentEntity).delete({ id: studentId })).rejects.toThrow(/FOREIGN KEY/);
  });

  it('fills default timestamps', async () => {
    const sessionId = await insertRow(db, SessionEntity, { section: 'A1', max_marks: 10 });
    const session = await db.getRepository(SessionEntity).findOneByOrFail({ id: sessionId });
    expect(session.started_at).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    expect(session.closed_at).toBeNull();
  });

  describe('assignments', () => {
    const semesterId = () => insertRow(db, SemesterEntity, { term: 'Spring', year: 2100 });
    const values = (semester_id: number) => ({ semester_id, title: 'HW1', due_at: '2100-01-01T00:00:00Z', max_marks: 10 });

    it('fills defaults', async () => {
      const id = await insertRow(db, AssignmentEntity, values(await semesterId()));
      const row = await db.getRepository(AssignmentEntity).findOneByOrFail({ id });
      expect(row.description).toBe('');
      expect(row.is_team).toBe(false);
      expect(row.submission_type).toBe('link');
      expect(row.created_at).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    });

    it('rejects an invalid submission_type', async () => {
      const bad = { ...values(await semesterId()), submission_type: 'email' as 'link' };
      await expect(insertRow(db, AssignmentEntity, bad)).rejects.toThrow(/CHECK/);
    });

    it('rejects an unknown semester_id', async () => {
      await expect(insertRow(db, AssignmentEntity, values(999))).rejects.toThrow(/FOREIGN KEY/);
    });
  });
});

describe('assignment submissions', () => {
  const individualId = 101;
  const teamAssignmentId = 102;
  const teamId = 201;
  let studentId: number;

  beforeEach(async () => {
    // Create a fake student.
    studentId = await insertRow(db, StudentEntity, {
      roll_number: '7501',
      name: 'Test Student',
      section: 'A1',
    });

    // Find the existing section and its semester.
    const [section] = await db.query(
      "SELECT id, semester_id FROM sections WHERE name = 'A1' ORDER BY id LIMIT 1",
    );

    // Seed a team when the ASG-04 teams table is available.
    const [teamsTable] = await db.query(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'teams'",
    );

    if (teamsTable) {
      await db.query(
        `INSERT INTO teams (id, semester_id, section_id, name)
         VALUES (?, ?, ?, ?)`,
        [teamId, section.semester_id, section.id, 'Test Team'],
      );
    }
    // Create individual and team assignments.
    const dueAt = '2026-12-31T12:00:00.000Z';

    await db.query(
      `INSERT INTO assignments
       (id, semester_id, title, due_at, max_marks, is_team)
       VALUES (?, ?, 'Individual Task', ?, 10, 0),
              (?, ?, 'Team Task', ?, 10, 1)`,
      [
        individualId, section.semester_id, dueAt,
        teamAssignmentId, section.semester_id, dueAt,
      ],
    );
  });

  const submit = (
    assignmentId: number,
    student: number | null,
    team: number | null,
  ) =>
    db.query(
      `INSERT INTO assignment_submissions
       (assignment_id, student_id, team_id, url, submitted_at)
       VALUES (?, ?, ?, ?, ?)`,
      [
        assignmentId,
        student,
        team,
        'https://example.test/solution',
        '2026-12-20T10:00:00.000Z',
      ],
    );

  it('rejects a submission with both owners', async () => {
    await expect(
      submit(individualId, studentId, teamId),
    ).rejects.toThrow(/CHECK/);
  });

  it('rejects a submission with neither owner', async () => {
    await expect(
      submit(individualId, null, null),
    ).rejects.toThrow(/CHECK/);
  });

  it('rejects duplicate student submissions', async () => {
    await submit(individualId, studentId, null);

    await expect(
      submit(individualId, studentId, null),
    ).rejects.toThrow(/UNIQUE/);
  });

  it('rejects duplicate team submissions', async () => {
    await submit(teamAssignmentId, null, teamId);

    await expect(
      submit(teamAssignmentId, null, teamId),
    ).rejects.toThrow(/UNIQUE/);
  });

  it('rejects an unknown assignment ID', async () => {
    await expect(
      submit(999999, studentId, null),
    ).rejects.toThrow(/FOREIGN KEY/);
  });

  it('deleting a student removes only their submission', async () => {
    await submit(individualId, studentId, null);
    await submit(teamAssignmentId, null, teamId);

    const submissions = () =>
      db.query(
        'SELECT student_id, team_id FROM assignment_submissions ORDER BY assignment_id',
      );

    expect(await submissions()).toEqual([
      { student_id: studentId, team_id: null },
      { student_id: null, team_id: teamId },
    ]);

    await db.getRepository(StudentEntity).delete({ id: studentId });

    expect(await submissions()).toEqual([
      { student_id: null, team_id: teamId },
    ]);
  });
});
