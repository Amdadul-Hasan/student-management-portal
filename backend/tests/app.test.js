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
