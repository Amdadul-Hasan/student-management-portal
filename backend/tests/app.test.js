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
