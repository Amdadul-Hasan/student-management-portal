process.env.ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'password';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createDb } = require('../src/db');
const { createApp } = require('../src/app');

test('GET /api/health returns ok', async () => {
  const db = createDb(':memory:');
  const app = createApp(db);
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { ok: true });
  db.close();
});

test('createApp throws in production when SESSION_SECRET is unset', () => {
  const originalEnv = process.env.NODE_ENV;
  const originalSecret = process.env.SESSION_SECRET;
  process.env.NODE_ENV = 'production';
  delete process.env.SESSION_SECRET;

  const db = createDb(':memory:');
  try {
    assert.throws(() => createApp(db), /SESSION_SECRET must be set/);
  } finally {
    db.close();
    process.env.NODE_ENV = originalEnv;
    if (originalSecret === undefined) {
      delete process.env.SESSION_SECRET;
    } else {
      process.env.SESSION_SECRET = originalSecret;
    }
  }
});

test('createApp throws in production when SESSION_SECRET is too short', () => {
  const originalEnv = process.env.NODE_ENV;
  const originalSecret = process.env.SESSION_SECRET;
  process.env.NODE_ENV = 'production';
  process.env.SESSION_SECRET = 'too-short';

  const db = createDb(':memory:');
  try {
    assert.throws(() => createApp(db), /SESSION_SECRET must be set/);
  } finally {
    db.close();
    process.env.NODE_ENV = originalEnv;
    if (originalSecret === undefined) {
      delete process.env.SESSION_SECRET;
    } else {
      process.env.SESSION_SECRET = originalSecret;
    }
  }
});

test('createApp succeeds in production when SESSION_SECRET is strong', async () => {
  const originalEnv = process.env.NODE_ENV;
  const originalSecret = process.env.SESSION_SECRET;
  process.env.NODE_ENV = 'production';
  process.env.SESSION_SECRET = 'a-sufficiently-long-production-secret';

  const db = createDb(':memory:');
  try {
    const app = createApp(db);
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { ok: true });
  } finally {
    db.close();
    process.env.NODE_ENV = originalEnv;
    if (originalSecret === undefined) {
      delete process.env.SESSION_SECRET;
    } else {
      process.env.SESSION_SECRET = originalSecret;
    }
  }
});

test('createApp sets trust proxy to 1 for Nginx reverse proxy', () => {
  const db = createDb(':memory:');
  try {
    const app = createApp(db);
    assert.equal(app.get('trust proxy'), 1);
  } finally {
    db.close();
  }
});

test('POST /api/login sets a session cookie in production when X-Forwarded-Proto is https', async () => {
  // Regression test for the production login bug: the session cookie is
  // `secure: true` in production, and with `trust proxy` set, Express only
  // considers a request secure when the proxy forwards
  // X-Forwarded-Proto: https. Nginx must set that header (see
  // nginx.conf.example) or express-session will silently never send
  // Set-Cookie, and the instructor gets bounced back to /login forever.
  const originalEnv = process.env.NODE_ENV;
  const originalSecret = process.env.SESSION_SECRET;
  process.env.NODE_ENV = 'production';
  process.env.SESSION_SECRET = 'a-sufficiently-long-production-secret';

  const db = createDb(':memory:');
  try {
    const app = createApp(db);
    const res = await request(app)
      .post('/api/login')
      .set('X-Forwarded-Proto', 'https')
      .send({ username: process.env.ADMIN_USERNAME, password: process.env.ADMIN_PASSWORD });

    assert.equal(res.status, 200);
    assert.ok(res.headers['set-cookie'], 'expected a Set-Cookie header when X-Forwarded-Proto is https');
  } finally {
    db.close();
    process.env.NODE_ENV = originalEnv;
    if (originalSecret === undefined) {
      delete process.env.SESSION_SECRET;
    } else {
      process.env.SESSION_SECRET = originalSecret;
    }
  }
});

test('POST /api/login does NOT set a session cookie in production when X-Forwarded-Proto is absent', async () => {
  // This is the regression-guard for the bug itself, not a bug in its own
  // right: with `trust proxy` on and a `secure: true` cookie, Express
  // derives req.secure from X-Forwarded-Proto. When that header is absent,
  // Express correctly treats the request as insecure and express-session
  // correctly withholds the cookie (sending it unconditionally would leak
  // a session cookie over what Express believes is plain HTTP). The actual
  // fix is Nginx always setting X-Forwarded-Proto for real requests;
  // this test documents and locks in the surrounding security behavior.
  const originalEnv = process.env.NODE_ENV;
  const originalSecret = process.env.SESSION_SECRET;
  process.env.NODE_ENV = 'production';
  process.env.SESSION_SECRET = 'a-sufficiently-long-production-secret';

  const db = createDb(':memory:');
  try {
    const app = createApp(db);
    const res = await request(app)
      .post('/api/login')
      .send({ username: process.env.ADMIN_USERNAME, password: process.env.ADMIN_PASSWORD });

    assert.equal(res.status, 200);
    assert.equal(res.headers['set-cookie'], undefined, 'expected no Set-Cookie header without X-Forwarded-Proto: https');
  } finally {
    db.close();
    process.env.NODE_ENV = originalEnv;
    if (originalSecret === undefined) {
      delete process.env.SESSION_SECRET;
    } else {
      process.env.SESSION_SECRET = originalSecret;
    }
  }
});

test('malformed JSON request returns clean 400 error without stack trace', async () => {
  const db = createDb(':memory:');
  const app = createApp(db);
  const res = await request(app)
    .post('/api/attendance/mark')
    .set('Content-Type', 'application/json')
    .send('{not valid json');

  assert.equal(res.status, 400);
  assert.deepEqual(res.body, { error: 'Invalid request' });
  // Verify no stack trace leaked
  assert(!res.text.includes(' at '), 'Response should not contain stack trace');
  assert(!res.text.includes('Error:'), 'Response should not contain Error keyword');
  db.close();
});
