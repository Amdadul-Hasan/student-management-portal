import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { SECTIONS } from 'portal-shared';
import { expectFailure, expectSuccess, insertStudent, useTestApp, insertRow } from '../helpers';
import { AttendanceEntity, ExamEntity, ExamSubmissionEntity, SessionEntity, StudentEntity } from '../../../backend/src/schemas';

const t = useTestApp();

describe('students auth', () => {
  it('every students endpoint requires admin', async () => {
    const calls = [
      request(t.app).get('/api/students'),
      request(t.app).post('/api/students').send({ roll_number: '1', name: 'A', section: 'A1' }),
      request(t.app).post('/api/students/bulk').send({ students: [] }),
      request(t.app).put('/api/students/1').send({ roll_number: '1', name: 'A' }),
      request(t.app).delete('/api/students/1'),
    ];
    for (const res of await Promise.all(calls)) expectFailure(res, 401, 'Not authenticated');
  });
});

describe('GET /api/students', () => {
  it('lists all students ordered by section then roll number', async () => {
    await insertStudent(t.db, '2', 'B1');
    await insertStudent(t.db, '3', 'A1');
    await insertStudent(t.db, '1', 'A1');
    const data = expectSuccess(await t.admin.get('/api/students'));
    expect(data.map((s: { roll_number: string }) => s.roll_number)).toEqual(['1', '3', '2']);
  });

  it('filters by section and returns an empty list for an unknown one', async () => {
    await insertStudent(t.db, '1', 'A1');
    await insertStudent(t.db, '2', 'B1');
    expect(expectSuccess(await t.admin.get('/api/students?section=B1'))).toHaveLength(1);
    expect(expectSuccess(await t.admin.get('/api/students?section=Z9'))).toEqual([]);
  });
});

describe('POST /api/students', () => {
  it('adds a student, GET ?section filters it', async () => {
    const created = expectSuccess(
      await t.admin.post('/api/students').send({ roll_number: '21', name: 'Alice', section: 'A1' }),
      201,
    );
    expect(created).toMatchObject({ roll_number: '21', name: 'Alice', section: 'A1', email: null });
    expect(typeof created.id).toBe('number');

    const list = expectSuccess(await t.admin.get('/api/students?section=A1'));
    expect(list).toHaveLength(1);
    expect(list[0].roll_number).toBe('21');
  });

  it('stores a numeric roll_number as a string', async () => {
    const created = expectSuccess(await t.admin.post('/api/students').send({ roll_number: 21, name: 'A', section: 'A1' }), 201);
    expect(created.roll_number).toBe('21');
  });

  it('rejects duplicate roll numbers with 409', async () => {
    await t.admin.post('/api/students').send({ roll_number: '21', name: 'Alice', section: 'A1' });
    const dup = await t.admin.post('/api/students').send({ roll_number: '21', name: 'Alice Two', section: 'A1' });
    expectFailure(dup, 409, 'Roll number 21 already exists');
  });

  it('rejects an invalid section', async () => {
    const res = await t.admin.post('/api/students').send({ roll_number: '21', name: 'Alice', section: 'Z9' });
    expectFailure(res, 400, /section must be one of/);
  });

  it('accepts every known section', async () => {
    for (const [i, section] of SECTIONS.entries()) {
      const res = await t.admin.post('/api/students').send({ roll_number: `s${i}`, name: 'A', section });
      expect(res.status).toBe(201);
    }
  });

  it('rejects missing fields', async () => {
    expectFailure(await t.admin.post('/api/students').send({ name: 'A', section: 'A1' }), 400, 'roll_number is required');
    expectFailure(await t.admin.post('/api/students').send({ roll_number: '1', section: 'A1' }), 400, /name/);
    expectFailure(await t.admin.post('/api/students').send({ roll_number: '1', name: 'A' }), 400, 'section is required');
    expectFailure(await t.admin.post('/api/students').send({}), 400);
    expectFailure(await t.admin.post('/api/students'), 400);
  });

  it('stores an optional email, trims it, and rejects a malformed one', async () => {
    const ok = expectSuccess(
      await t.admin.post('/api/students').send({ roll_number: '1', name: 'A', email: ' a@x.com ', section: 'A1' }),
      201,
    );
    expect(ok.email).toBe('a@x.com');
    expectSuccess(await t.admin.post('/api/students').send({ roll_number: '2', name: 'B', section: 'A1' }), 201);
    expectSuccess(await t.admin.post('/api/students').send({ roll_number: '4', name: 'D', email: '', section: 'A1' }), 201);
    expectFailure(
      await t.admin.post('/api/students').send({ roll_number: '3', name: 'C', email: 'nope', section: 'A1' }),
      400,
      'email is not valid',
    );

    const list = expectSuccess(await t.admin.get('/api/students?section=A1'));
    expect(list.map((s: { email: string | null }) => s.email)).toEqual(['a@x.com', null, null]);
  });
});

describe('POST /api/students/bulk', () => {
  it('imports a list and skips duplicates', async () => {
    const students = [
      { roll_number: '1', name: 'A', section: 'B1' },
      { roll_number: 2, name: 'B', section: 'B1', email: 'b@x.com' },
    ];
    const first = expectSuccess(await t.admin.post('/api/students/bulk').send({ students }), 201);
    expect(first).toEqual({ inserted: 2, skipped: 0 });

    const second = expectSuccess(await t.admin.post('/api/students/bulk').send({ students }), 201);
    expect(second).toEqual({ inserted: 0, skipped: 2 });

    const list = expectSuccess(await t.admin.get('/api/students?section=B1'));
    expect(list.map((s: { roll_number: string }) => s.roll_number)).toEqual(['1', '2']);
    expect(list[1].email).toBe('b@x.com');
  });

  it('skips only the rows that already exist', async () => {
    await insertStudent(t.db, '1', 'A1');
    const res = await t.admin.post('/api/students/bulk').send({
      students: [
        { roll_number: '1', name: 'A', section: 'A1' },
        { roll_number: '2', name: 'B', section: 'A1' },
      ],
    });
    expect(expectSuccess(res, 201)).toEqual({ inserted: 1, skipped: 1 });
  });

  it('rejects an empty or missing students array', async () => {
    expectFailure(await t.admin.post('/api/students/bulk').send({ students: [] }), 400, 'students must be a non-empty array');
    expectFailure(await t.admin.post('/api/students/bulk').send({ students: 'x' }), 400, 'students must be a non-empty array');
    expectFailure(await t.admin.post('/api/students/bulk').send({}), 400);
  });

  it('is all-or-nothing: one invalid row rejects the whole request', async () => {
    const res = await t.admin.post('/api/students/bulk').send({
      students: [
        { roll_number: '1', name: 'A', section: 'A1' },
        { roll_number: '2', name: 'B', section: 'Z9' },
      ],
    });
    expectFailure(res, 400, /section must be one of/);
    expect(await t.db.getRepository(StudentEntity).count()).toBe(0);
  });

  it('rejects a malformed email in a row', async () => {
    const res = await t.admin.post('/api/students/bulk').send({
      students: [{ roll_number: '1', name: 'A', section: 'A1', email: 'nope' }],
    });
    expectFailure(res, 400, 'email is not valid');
  });
});

describe('PUT /api/students/:id', () => {
  it('edits a student, keeping the section unless one is sent', async () => {
    const a = expectSuccess(await t.admin.post('/api/students').send({ roll_number: '1', name: 'A', section: 'A1' }), 201);

    const ok = expectSuccess(await t.admin.put(`/api/students/${a.id}`).send({ roll_number: '10', name: 'A2', email: 'a@x.com' }));
    expect(ok).toMatchObject({ roll_number: '10', name: 'A2', email: 'a@x.com', section: 'A1' });

    const moved = expectSuccess(await t.admin.put(`/api/students/${a.id}`).send({ roll_number: '10', name: 'A2', section: 'B1' }));
    expect(moved.section).toBe('B1');
    // email is part of the full replacement, so omitting it clears it
    expect(moved.email).toBeNull();
  });

  it('rejects an invalid section, a bad email and missing fields with 400', async () => {
    const a = expectSuccess(await t.admin.post('/api/students').send({ roll_number: '1', name: 'A', section: 'A1' }), 201);
    expectFailure(await t.admin.put(`/api/students/${a.id}`).send({ roll_number: '1', name: 'A', section: 'Z9' }), 400, /section must be one of/);
    expectFailure(await t.admin.put(`/api/students/${a.id}`).send({ roll_number: '1', name: 'A', email: 'nope' }), 400, 'email is not valid');
    expectFailure(await t.admin.put(`/api/students/${a.id}`).send({ name: 'A' }), 400, 'roll_number is required');
    expectFailure(await t.admin.put(`/api/students/${a.id}`).send({ roll_number: '1' }), 400, /name/);
  });

  it('returns 409 for a duplicate roll number', async () => {
    const a = expectSuccess(await t.admin.post('/api/students').send({ roll_number: '1', name: 'A', section: 'A1' }), 201);
    await t.admin.post('/api/students').send({ roll_number: '2', name: 'B', section: 'A1' });
    expectFailure(await t.admin.put(`/api/students/${a.id}`).send({ roll_number: '2', name: 'A2' }), 409, 'Roll number 2 already exists');
  });

  it('returns 404 for an unknown id', async () => {
    expectFailure(await t.admin.put('/api/students/999').send({ roll_number: '5', name: 'X' }), 404, 'Student not found');
  });
});

describe('non-numeric student ids', () => {
  it('answer 404 for PUT and DELETE', async () => {
    expectFailure(await t.admin.put('/api/students/abc').send({ roll_number: '1', name: 'A' }), 404, 'Student not found');
    expectFailure(await t.admin.delete('/api/students/abc'), 404, 'Student not found');
  });
});

describe('DELETE /api/students/:id', () => {
  it('removes the student with attendance and submissions', async () => {
    const id = await insertStudent(t.db, '1', 'A1');
    const sessionId = await insertRow(t.db, SessionEntity, { section: 'A1', max_marks: 10 });
    await insertRow(t.db, AttendanceEntity, { session_id: sessionId, student_id: id });
    const examId = await insertRow(t.db, ExamEntity, { title: 't', questions: '[]', share_token: 'tok' });
    await insertRow(t.db, ExamSubmissionEntity, { exam_id: examId, student_id: id, answers: '[]', score: 0 });

    expect(expectSuccess(await t.admin.delete(`/api/students/${id}`))).toEqual({ deleted: true });
    for (const entity of [StudentEntity, AttendanceEntity, ExamSubmissionEntity]) {
      expect(await t.db.getRepository(entity).count()).toBe(0);
    }
    // the session and exam themselves stay
    expect(await t.db.getRepository(SessionEntity).count()).toBe(1);
    expect(await t.db.getRepository(ExamEntity).count()).toBe(1);

    expectFailure(await t.admin.delete(`/api/students/${id}`), 404, 'Student not found');
  });

  it('leaves other students untouched', async () => {
    const a = await insertStudent(t.db, '1');
    await insertStudent(t.db, '2');
    await t.admin.delete(`/api/students/${a}`);
    expect((await t.db.getRepository(StudentEntity).find()).map((s) => s.roll_number)).toEqual(['2']);
  });
});
