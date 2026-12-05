import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import knex, { type Knex } from 'knex';
import { createDb } from '../../backend/src/db';
import { createSchema } from '../../backend/src/schemas';

let db: Knex;
beforeEach(async () => {
  db = await createDb(':memory:');
});
afterEach(async () => {
  await db.destroy();
});

describe('createSchema', () => {
  it('is idempotent and keeps existing rows', async () => {
    await db('students').insert({ roll_number: '1', name: 'A', section: 'A1' });
    await createSchema(db);
    await createSchema(db);
    expect(await db('students').count({ n: '*' })).toEqual([{ n: 1 }]);
  });

  it('adds the email column to a students table created before it existed', async () => {
    const old = knex({
      client: 'better-sqlite3',
      connection: { filename: ':memory:' },
      useNullAsDefault: true,
      pool: { min: 1, max: 1 },
    });
    try {
      await old.schema.createTable('students', (t) => {
        t.integer('id').primary();
        t.text('roll_number').notNullable().unique();
        t.text('name').notNullable();
        t.text('section').notNullable();
      });
      await old('students').insert({ roll_number: '1', name: 'A', section: 'A1' });
      expect(await old.schema.hasColumn('students', 'email')).toBe(false);

      await createSchema(old);

      expect(await old.schema.hasColumn('students', 'email')).toBe(true);
      expect(await old('students').first()).toMatchObject({ roll_number: '1', email: null });
    } finally {
      await old.destroy();
    }
  });

  it('enforces the section CHECK on students and sessions', async () => {
    await expect(db('students').insert({ roll_number: '1', name: 'A', section: 'Z9' })).rejects.toThrow(/CHECK/);
    await expect(db('sessions').insert({ section: 'Z9', max_marks: 10 })).rejects.toThrow(/CHECK/);
  });

  it('enforces the session status CHECK and defaults it to active', async () => {
    await expect(db('sessions').insert({ section: 'A1', max_marks: 10, status: 'paused' })).rejects.toThrow(/CHECK/);
    const [id] = await db('sessions').insert({ section: 'A1', max_marks: 10 });
    expect((await db('sessions').where({ id }).first()).status).toBe('active');
  });

  it('enforces UNIQUE roll_number', async () => {
    await db('students').insert({ roll_number: '1', name: 'A', section: 'A1' });
    await expect(db('students').insert({ roll_number: '1', name: 'B', section: 'B1' })).rejects.toThrow(/UNIQUE/);
  });

  it('enforces UNIQUE exam share_token, attendance pair and submission pair', async () => {
    await db('exams').insert({ title: 't', questions: '[]', share_token: 'tok' });
    await expect(db('exams').insert({ title: 'u', questions: '[]', share_token: 'tok' })).rejects.toThrow(/UNIQUE/);

    const [studentId] = await db('students').insert({ roll_number: '1', name: 'A', section: 'A1' });
    const [sessionId] = await db('sessions').insert({ section: 'A1', max_marks: 10 });
    await db('attendance').insert({ session_id: sessionId, student_id: studentId });
    await expect(db('attendance').insert({ session_id: sessionId, student_id: studentId })).rejects.toThrow(/UNIQUE/);

    const exam = await db('exams').first();
    const sub = { exam_id: exam.id, student_id: studentId, answers: '[]', score: 0 };
    await db('exam_submissions').insert(sub);
    await expect(db('exam_submissions').insert(sub)).rejects.toThrow(/UNIQUE/);
  });

  it('enforces foreign keys', async () => {
    await expect(db('attendance').insert({ session_id: 99, student_id: 99 })).rejects.toThrow(/FOREIGN KEY/);
    await expect(
      db('exam_submissions').insert({ exam_id: 99, student_id: 99, answers: '[]', score: 0 }),
    ).rejects.toThrow(/FOREIGN KEY/);

    const [studentId] = await db('students').insert({ roll_number: '1', name: 'A', section: 'A1' });
    const [sessionId] = await db('sessions').insert({ section: 'A1', max_marks: 10 });
    await db('attendance').insert({ session_id: sessionId, student_id: studentId });
    await expect(db('students').where({ id: studentId }).del()).rejects.toThrow(/FOREIGN KEY/);
  });

  it('fills default timestamps', async () => {
    const [sessionId] = await db('sessions').insert({ section: 'A1', max_marks: 10 });
    const session = await db('sessions').where({ id: sessionId }).first();
    expect(session.started_at).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    expect(session.closed_at).toBeNull();
  });
});
