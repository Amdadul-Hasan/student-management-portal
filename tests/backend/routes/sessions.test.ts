import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { expectFailure, expectSuccess, insertStudent, useTestApp } from '../helpers';

const t = useTestApp();

async function seedStudents() {
  await insertStudent(t.db, '1', 'A1', 'Alice');
  await insertStudent(t.db, '2', 'A1', 'Bob');
}

describe('sessions auth', () => {
  it('every sessions endpoint requires admin', async () => {
    const calls = [
      request(t.app).post('/api/sessions').send({ section: 'A1', max_marks: 10 }),
      request(t.app).patch('/api/sessions/1/close'),
      request(t.app).get('/api/sessions'),
      request(t.app).get('/api/sessions/1'),
    ];
    for (const res of await Promise.all(calls)) expectFailure(res, 401, 'Not authenticated');
  });
});

describe('POST /api/sessions', () => {
  it('starts an active session', async () => {
    await seedStudents();
    const data = expectSuccess(await t.admin.post('/api/sessions').send({ section: 'A1', max_marks: 10 }), 201);
    expect(data).toMatchObject({ section: 'A1', max_marks: 10, status: 'active' });
    expect(typeof data.id).toBe('number');
  });

  it('rejects a second active session with 409', async () => {
    await t.admin.post('/api/sessions').send({ section: 'A1', max_marks: 10 });
    const second = await t.admin.post('/api/sessions').send({ section: 'A2', max_marks: 10 });
    expectFailure(second, 409, 'A session is already active. Close it before starting a new one.');
  });

  it('rejects invalid bodies with 400', async () => {
    expectFailure(await t.admin.post('/api/sessions').send({ section: 'Z9', max_marks: 10 }), 400);
    expectFailure(await t.admin.post('/api/sessions').send({ max_marks: 10 }), 400);
    expectFailure(await t.admin.post('/api/sessions').send({ section: 'A1' }), 400);
    expectFailure(await t.admin.post('/api/sessions').send({ section: 'A1', max_marks: 0 }), 400);
    expectFailure(await t.admin.post('/api/sessions').send({ section: 'A1', max_marks: -5 }), 400);
    expectFailure(await t.admin.post('/api/sessions').send({ section: 'A1', max_marks: 'ten' }), 400);
    expectFailure(await t.admin.post('/api/sessions'), 400);
    expect(await t.db('sessions').count({ n: '*' })).toEqual([{ n: 0 }]);
  });
});

describe('PATCH /api/sessions/:id/close', () => {
  it('closes the active session, allowing a new one', async () => {
    const start = expectSuccess(await t.admin.post('/api/sessions').send({ section: 'A1', max_marks: 10 }), 201);
    expect(expectSuccess(await t.admin.patch(`/api/sessions/${start.id}/close`))).toEqual({ ok: true });

    const closed = await t.db('sessions').where({ id: start.id }).first();
    expect(closed.status).toBe('closed');
    expect(closed.closed_at).not.toBeNull();

    expectSuccess(await t.admin.post('/api/sessions').send({ section: 'A2', max_marks: 10 }), 201);
  });

  it('returns 404 for an unknown or already closed session', async () => {
    expectFailure(await t.admin.patch('/api/sessions/999/close'), 404, 'No active session with that id');
    const start = expectSuccess(await t.admin.post('/api/sessions').send({ section: 'A1', max_marks: 10 }), 201);
    await t.admin.patch(`/api/sessions/${start.id}/close`);
    expectFailure(await t.admin.patch(`/api/sessions/${start.id}/close`), 404, 'No active session with that id');
  });
});

describe('GET /api/sessions/:id', () => {
  it('reports present and absent roll numbers', async () => {
    await seedStudents();
    await insertStudent(t.db, '3', 'B1', 'Other section');
    const start = expectSuccess(await t.admin.post('/api/sessions').send({ section: 'A1', max_marks: 10 }), 201);
    const student = await t.db('students').where({ roll_number: '1' }).first();
    await t.db('attendance').insert({ session_id: start.id, student_id: student.id });

    const data = expectSuccess(await t.admin.get(`/api/sessions/${start.id}`));
    expect(data).toMatchObject({ id: start.id, section: 'A1', status: 'active' });
    expect(data.present).toEqual(['1']);
    expect(data.absent).toEqual(['2']);
  });

  it('returns 404 for an unknown session', async () => {
    expectFailure(await t.admin.get('/api/sessions/999'), 404, 'Session not found');
  });
});

describe('GET /api/sessions', () => {
  it('lists history with present/total counts', async () => {
    await seedStudents();
    const start = expectSuccess(await t.admin.post('/api/sessions').send({ section: 'A1', max_marks: 10 }), 201);
    const res = expectSuccess(await t.admin.get('/api/sessions'));
    expect(res).toHaveLength(1);
    expect(res[0]).toMatchObject({ id: start.id, total_students: 2, present_count: 0 });

    const alice = await t.db('students').where({ roll_number: '1' }).first();
    await t.db('attendance').insert({ session_id: start.id, student_id: alice.id });
    const after = expectSuccess(await t.admin.get('/api/sessions'));
    expect(after[0].present_count).toBe(1);
  });

  it('lists the newest session first', async () => {
    const a = expectSuccess(await t.admin.post('/api/sessions').send({ section: 'A1', max_marks: 10 }), 201);
    await t.admin.patch(`/api/sessions/${a.id}/close`);
    const b = expectSuccess(await t.admin.post('/api/sessions').send({ section: 'A2', max_marks: 5 }), 201);
    const list = expectSuccess(await t.admin.get('/api/sessions'));
    expect(list.map((s: { id: number }) => s.id)).toEqual([b.id, a.id]);
  });

  it('returns an empty list when there are no sessions', async () => {
    expect(expectSuccess(await t.admin.get('/api/sessions'))).toEqual([]);
  });
});
