import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { expectFailure, expectSuccess, insertStudent, useTestApp } from '../helpers';

const t = useTestApp();

async function seed() {
  await insertStudent(t.db, '1', 'A1', 'Alice');
  await insertStudent(t.db, '2', 'B1', 'Bob');
}

async function startSession(section = 'A1') {
  await t.db('sessions').insert({ section, max_marks: 10, status: 'active' });
}

const attendanceCount = async () => Number((await t.db('attendance').count({ c: '*' }))[0].c);

describe('GET /api/attendance/status (public)', () => {
  it('reports no active session without logging in', async () => {
    await seed();
    const res = await request(t.app).get('/api/attendance/status');
    expect(expectSuccess(res)).toEqual({ active: false });
  });

  it('reports the active session', async () => {
    await seed();
    await startSession();
    const data = expectSuccess(await request(t.app).get('/api/attendance/status'));
    expect(data).toMatchObject({ active: true, section: 'A1', max_marks: 10 });
    expect(typeof data.started_at).toBe('string');
  });

  it('reports inactive again once the session is closed', async () => {
    await startSession();
    await t.db('sessions').update({ status: 'closed' });
    expect(expectSuccess(await request(t.app).get('/api/attendance/status'))).toEqual({ active: false });
  });
});

describe('POST /api/attendance/mark (public)', () => {
  it('rejects when no session is active', async () => {
    await seed();
    const res = await request(t.app).post('/api/attendance/mark').send({ roll_number: '1' });
    expectFailure(res, 409, 'No attendance session is currently active');
  });

  it('marks a matching student present', async () => {
    await seed();
    await startSession();
    const res = await request(t.app).post('/api/attendance/mark').send({ roll_number: '1' });
    expect(expectSuccess(res)).toEqual({ ok: true, roll_number: '1' });
    expect(await attendanceCount()).toBe(1);
  });

  it('accepts a numeric roll_number', async () => {
    await seed();
    await startSession();
    const res = await request(t.app).post('/api/attendance/mark').send({ roll_number: 1 });
    expect(expectSuccess(res).roll_number).toBe('1');
  });

  it('is idempotent for repeat submissions', async () => {
    await seed();
    await startSession();
    await request(t.app).post('/api/attendance/mark').send({ roll_number: '1' });
    const second = await request(t.app).post('/api/attendance/mark').send({ roll_number: '1' });
    expectSuccess(second);
    expect(await attendanceCount()).toBe(1);
  });

  it('rejects a roll number from a different section', async () => {
    await seed();
    await startSession();
    const res = await request(t.app).post('/api/attendance/mark').send({ roll_number: '2' });
    expectFailure(res, 409, "This roll number isn't in the section currently running");
    expect(await attendanceCount()).toBe(0);
  });

  it('rejects an unknown roll number', async () => {
    await seed();
    await startSession();
    const res = await request(t.app).post('/api/attendance/mark').send({ roll_number: '999' });
    expectFailure(res, 404, 'Roll number not found');
  });

  it('rejects a missing or empty roll_number with 400', async () => {
    await startSession();
    expectFailure(await request(t.app).post('/api/attendance/mark').send({}), 400, /roll_number is required/);
    expectFailure(await request(t.app).post('/api/attendance/mark').send({ roll_number: '' }), 400, /roll_number/);
    expectFailure(await request(t.app).post('/api/attendance/mark').send({ roll_number: ['1'] }), 400);
    expectFailure(await request(t.app).post('/api/attendance/mark'), 400);
  });
});
