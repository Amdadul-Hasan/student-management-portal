import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { expectFailure, expectSuccess, insertRow, insertStudent, useTestApp } from '../helpers';
import { AttendanceEntity, SessionEntity, UserEntity } from '../../../backend/src/schemas';
import { createApp } from '../../../backend/src/app';

const t = useTestApp();

async function studentAgent(roll_number?: string) {
  const agent = request.agent(t.app);
  const response = await agent.post('/api/test/login-as-student').send(
    roll_number === undefined ? {} : { roll_number },
  );
  expect(response.status).toBe(200);
  return agent;
}

describe('POST /api/test/login-as-student', () => {
  it('creates a linked student session and reuses its user', async () => {
    await insertStudent(t.db, '5001', 'A2', 'Flow First');
    const agent = await studentAgent('5001');

    expect(expectSuccess(await agent.get('/api/me'))).toEqual({
      role: 'student',
      user_id: expect.any(Number),
      student_id: expect.any(Number),
      student: { roll_number: '5001', name: 'Flow First', section: 'A2' },
    });

    await agent.post('/api/test/login-as-student').send({ roll_number: '5001' }).expect(200);
    expect(await t.db.getRepository(UserEntity).count()).toBe(1);
  });

  it('creates an unlinked student session when the roll number is omitted', async () => {
    const agent = await studentAgent();

    expect(expectSuccess(await agent.get('/api/me'))).toEqual({
      role: 'student',
      user_id: expect.any(Number),
      student: null,
    });
    expectFailure(await agent.post('/api/attendance/mark'), 403, 'Student account is not linked');
  });

  it('rejects a roll number that does not exist', async () => {
    expectFailure(
      await request(t.app).post('/api/test/login-as-student').send({ roll_number: '9999' }),
      404,
      'Student not found',
    );
  });

  it('does not register the test sign-in route outside test mode', async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    const previousSessionSecret = process.env.SESSION_SECRET;
    const previousGoogleClientId = process.env.GOOGLE_CLIENT_ID;
    const previousGoogleClientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const previousGoogleRedirectUri = process.env.GOOGLE_REDIRECT_URI;

    try {
      process.env.NODE_ENV = 'production';
      process.env.SESSION_SECRET = 'test-secret-long-enough';
      process.env.GOOGLE_CLIENT_ID = 'test-client';
      process.env.GOOGLE_CLIENT_SECRET = 'test-secret';
      process.env.GOOGLE_REDIRECT_URI = 'http://127.0.0.1/auth/google/callback';
      expectFailure(
        await request(createApp(t.db)).post('/api/test/login-as-student').send({}),
        404,
        'Not found',
      );
    } finally {
      if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previousNodeEnv;

      if (previousSessionSecret === undefined) delete process.env.SESSION_SECRET;
      else process.env.SESSION_SECRET = previousSessionSecret;

      if (previousGoogleClientId === undefined) delete process.env.GOOGLE_CLIENT_ID;
      else process.env.GOOGLE_CLIENT_ID = previousGoogleClientId;

      if (previousGoogleClientSecret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
      else process.env.GOOGLE_CLIENT_SECRET = previousGoogleClientSecret;

      if (previousGoogleRedirectUri === undefined) delete process.env.GOOGLE_REDIRECT_URI;
      else process.env.GOOGLE_REDIRECT_URI = previousGoogleRedirectUri;
    }
  });
});

describe('GET /api/me/attendance', () => {
  it('returns only closed sessions for the signed-in student', async () => {
    const studentId = await insertStudent(t.db, '5001', 'A2', 'Flow First');
    const otherStudentId = await insertStudent(t.db, '5002', 'A2', 'Flow Second');
    const attendedSessionId = await insertRow(t.db, SessionEntity, {
      section: 'A2',
      name: 'Earlier session',
      max_marks: 10,
      status: 'closed',
      started_at: '2026-01-01 09:00:00',
    });
    await insertRow(t.db, AttendanceEntity, { session_id: attendedSessionId, student_id: studentId });
    const laterSessionId = await insertRow(t.db, SessionEntity, {
      section: 'A2',
      name: 'Later session',
      max_marks: 10,
      status: 'closed',
      started_at: '2026-01-02 09:00:00',
    });
    await insertRow(t.db, AttendanceEntity, { session_id: laterSessionId, student_id: otherStudentId });
    await insertRow(t.db, SessionEntity, { section: 'A2', max_marks: 10, status: 'active' });
    await insertRow(t.db, SessionEntity, {
      section: 'B2',
      max_marks: 10,
      status: 'closed',
      started_at: '2026-01-03 09:00:00',
    });
    const agent = await studentAgent('5001');

    expect(expectSuccess(await agent.get('/api/me/attendance'))).toMatchObject({
      percentage: 50,
      held: 2,
      attended: 1,
      sessions: [
        { name: 'Later session', status: 'absent' },
        { name: 'Earlier session', status: 'present' },
      ],
    });
  });

  it('rejects anonymous, instructor, and unlinked accounts', async () => {
    expectFailure(await request(t.app).get('/api/me/attendance'), 401, 'Not authenticated');
    expectFailure(await t.admin.get('/api/me/attendance'), 403, 'Student access required');

    const unlinked = await studentAgent();
    expectFailure(await unlinked.get('/api/me/attendance'), 403, 'Student account is not linked');
  });

  it('returns an empty result when the student has no closed sessions', async () => {
    await insertStudent(t.db, '5001', 'A2', 'Flow First');
    const agent = await studentAgent('5001');

    expect(expectSuccess(await agent.get('/api/me/attendance'))).toEqual({
      percentage: 0,
      held: 0,
      attended: 0,
      sessions: [],
    });
  });
});
