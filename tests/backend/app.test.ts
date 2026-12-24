import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { Response } from 'supertest';
import type { DataSource } from 'typeorm';
import { createDb } from '../../backend/src/db';
import { createApp } from '../../backend/src/app';
import { ADMIN, expectFailure, expectSuccess, insertStudent } from './helpers';

let db: DataSource;
beforeEach(async () => {
  db = await createDb(':memory:');
});
afterEach(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  if (db.isInitialized) await db.destroy();
});

const STRONG_SECRET = 'a-sufficiently-long-production-secret';

function stubProductionGoogleEnv() {
  vi.stubEnv('GOOGLE_CLIENT_ID', 'test-client-id.apps.googleusercontent.com');
  vi.stubEnv('GOOGLE_CLIENT_SECRET', 'test-client-secret');
  vi.stubEnv('GOOGLE_REDIRECT_URI', 'https://portal.example.edu/api/auth/google/callback');
}

describe('app basics', () => {
  it('GET /api/health returns ok in the success envelope', async () => {
    const res = await request(createApp(db)).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: { ok: true }, error: null });
  });

  it('sets trust proxy to 1 for the Nginx reverse proxy', () => {
    expect(createApp(db).get('trust proxy')).toBe(1);
  });
});

describe('SESSION_SECRET in production', () => {
  it('createApp throws when SESSION_SECRET is unset', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('SESSION_SECRET', '');
    expect(() => createApp(db)).toThrow(/SESSION_SECRET must be set/);
  });

  it('createApp throws when SESSION_SECRET is too short', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('SESSION_SECRET', 'too-short');
    expect(() => createApp(db)).toThrow(/SESSION_SECRET must be set/);
  });

  it('createApp succeeds when SESSION_SECRET is strong', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('SESSION_SECRET', STRONG_SECRET);
    stubProductionGoogleEnv();
    const res = await request(createApp(db)).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: { ok: true }, error: null });
  });

  it('createApp falls back to a dev secret outside production', () => {
    vi.stubEnv('SESSION_SECRET', '');
    expect(() => createApp(db)).not.toThrow();
  });
});

describe('session cookie in production', () => {
  it('POST /api/login sets a session cookie when X-Forwarded-Proto is https', async () => {
    // Regression test for the production login bug: the session cookie is
    // `secure: true` in production, and with `trust proxy` set, Express only
    // considers a request secure when the proxy forwards
    // X-Forwarded-Proto: https. Nginx must set that header (see
    // nginx.conf.example) or express-session will silently never send
    // Set-Cookie, and the instructor gets bounced back to /login forever.
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('SESSION_SECRET', STRONG_SECRET);
    stubProductionGoogleEnv();
    const res = await request(createApp(db)).post('/api/login').set('X-Forwarded-Proto', 'https').send(ADMIN);

    expect(res.status).toBe(200);
    const cookie = String(res.headers['set-cookie']);
    expect(res.headers['set-cookie'], 'expected a Set-Cookie header when X-Forwarded-Proto is https').toBeDefined();
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/Secure/);
    expect(cookie).toMatch(/SameSite=Lax/);
  });

  it('POST /api/login does NOT set a session cookie when X-Forwarded-Proto is absent', async () => {
    // Regression-guard for the bug itself, not a bug in its own right: with
    // `trust proxy` on and a `secure: true` cookie, Express derives req.secure
    // from X-Forwarded-Proto. When that header is absent, Express correctly
    // treats the request as insecure and express-session correctly withholds
    // the cookie (sending it unconditionally would leak a session cookie over
    // what Express believes is plain HTTP). The actual fix is Nginx always
    // setting X-Forwarded-Proto for real requests; this test documents and
    // locks in the surrounding security behavior.
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('SESSION_SECRET', STRONG_SECRET);
    stubProductionGoogleEnv();
    const res = await request(createApp(db)).post('/api/login').send(ADMIN);

    expect(res.status).toBe(200);
    expect(res.headers['set-cookie'], 'expected no Set-Cookie header without X-Forwarded-Proto: https').toBeUndefined();
  });
});

describe('response envelope on every failure', () => {
  it('malformed JSON returns a clean 400 without a stack trace', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(createApp(db))
      .post('/api/attendance/mark')
      .set('Content-Type', 'application/json')
      .send('{not valid json');

    expect(res.body).toEqual({ success: false, data: null, error: 'Invalid request' });
    expect(res.status).toBe(400);
    expect(res.text).not.toContain(' at ');
    expect(res.text).not.toContain('Error:');
  });

  it('does not log the offending request body on a JSON parse failure', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    await request(createApp(db))
      .post('/api/attendance/mark')
      .set('Content-Type', 'application/json')
      .send('{"password": "hunter2"');
    expect(JSON.stringify(spy.mock.calls)).not.toContain('hunter2');
  });

  it('unmatched /api routes return a JSON 404 envelope', async () => {
    const app = createApp(db);
    for (const res of [
      await request(app).get('/api/nope'),
      await request(app).post('/api/students/1/nope'),
      await request(app).delete('/api/health'),
    ]) {
      expectFailure(res, 404, 'Not found');
      expect(res.headers['content-type']).toMatch(/json/);
    }
  });

  it('an unexpected server fault returns a 500 envelope without leaking details', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = createApp(db);
    const agent = request.agent(app);
    await agent.post('/api/login').send(ADMIN);
    // Closed database: the next query rejects, and Express 5 forwards it to the error handler.
    await db.destroy();
    const res = await agent.get('/api/students');
    expectFailure(res, 500, 'Internal server error');
    expect(res.text).not.toMatch(/destroy|typeorm|Error:/i);
    expect(spy).toHaveBeenCalled();
    // afterEach only destroys the db if it is still initialized
  });

  it('every non-2xx response uses the failure envelope', async () => {
    const app = createApp(db);
    const agent = request.agent(app);
    await agent.post('/api/login').send(ADMIN);
    await insertStudent(db, '1');

    const cases: [string, PromiseLike<Response>][] = [
      ['401 admin route without session', request(app).get('/api/students')],
      ['400 validation', agent.post('/api/sessions').send({})],
      ['404 unknown id', agent.get('/api/sessions/999')],
      ['404 unknown api route', request(app).get('/api/nope')],
      ['409 duplicate', agent.post('/api/students').send({ roll_number: '1', name: 'B', section: 'A1' })],
      ['409 no active session', request(app).post('/api/attendance/mark').send({ roll_number: '1' })],
    ];
    for (const [label, pending] of cases) {
      const res = await pending;
      expect(res.status, label).toBeGreaterThanOrEqual(400);
      expect(res.body, label).toMatchObject({ success: false, data: null });
      expect(typeof res.body.error, label).toBe('string');
      expect(Object.keys(res.body).sort(), label).toEqual(['data', 'error', 'success']);
    }
  });

  it('every 2xx response uses the success envelope', async () => {
    const app = createApp(db);
    const agent = request.agent(app);
    await agent.post('/api/login').send(ADMIN);
    for (const res of [
      await request(app).get('/api/health'),
      await request(app).get('/api/me'),
      await request(app).get('/api/attendance/status'),
      await agent.get('/api/students'),
      await agent.get('/api/dashboard'),
    ]) {
      expect(res.status).toBe(200);
      expect(Object.keys(res.body).sort()).toEqual(['data', 'error', 'success']);
      expectSuccess(res);
    }
  });
});

describe('login session persistence', () => {
  it('keeps the admin logged in after a restart (new app, same db)', async () => {
    const login = await request(createApp(db)).post('/api/login').send(ADMIN);
    expect(login.status).toBe(200);

    const cookie = login.headers['set-cookie'];
    expect(String(cookie)).toMatch(/Expires=/);

    const restarted = createApp(db);
    const me = await request(restarted).get('/api/me').set('Cookie', cookie);
    expect(expectSuccess(me)).toEqual({ role: 'admin', user_id: null });
  });

  it('forgets the session after logout', async () => {
    const app = createApp(db);
    const login = await request(app).post('/api/login').send(ADMIN);
    const cookie = login.headers['set-cookie'];
    await request(app).post('/api/logout').set('Cookie', cookie);

    const me = await request(createApp(db)).get('/api/me').set('Cookie', cookie);
    expect(expectSuccess(me)).toEqual({ role: null, user_id: null });
  });
});
