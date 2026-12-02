process.env.ADMIN_USERNAME = 'admin';
process.env.ADMIN_PASSWORD = 'password123';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createDb } = require('../src/db');
const { createApp } = require('../src/app');

function seed(db) {
  const insert = db.prepare('INSERT INTO students (roll_number, name, section) VALUES (?, ?, ?)');
  insert.run('1', 'Alice', 'A1');
  insert.run('2', 'Bob', 'B1');
}

test('GET /api/attendance/status reports no active session', async () => {
  const db = createDb(':memory:');
  seed(db);
  const app = createApp(db);
  const res = await request(app).get('/api/attendance/status');
  assert.deepEqual(res.body, { active: false });
  db.close();
});

test('POST /api/attendance/mark rejects when no session is active', async () => {
  const db = createDb(':memory:');
  seed(db);
  const app = createApp(db);
  const res = await request(app).post('/api/attendance/mark').send({ roll_number: '1' });
  assert.equal(res.status, 409);
  db.close();
});

test('POST /api/attendance/mark marks a matching student present', async () => {
  const db = createDb(':memory:');
  seed(db);
  db.prepare("INSERT INTO sessions (section, max_marks, status) VALUES ('A1', 10, 'active')").run();
  const app = createApp(db);

  const statusRes = await request(app).get('/api/attendance/status');
  assert.equal(statusRes.body.active, true);
  assert.equal(statusRes.body.section, 'A1');

  const res = await request(app).post('/api/attendance/mark').send({ roll_number: '1' });
  assert.equal(res.status, 200);

  const count = db.prepare('SELECT COUNT(*) AS c FROM attendance').get().c;
  assert.equal(count, 1);
  db.close();
});

test('POST /api/attendance/mark is idempotent for repeat submissions', async () => {
  const db = createDb(':memory:');
  seed(db);
  db.prepare("INSERT INTO sessions (section, max_marks, status) VALUES ('A1', 10, 'active')").run();
  const app = createApp(db);

  await request(app).post('/api/attendance/mark').send({ roll_number: '1' });
  const second = await request(app).post('/api/attendance/mark').send({ roll_number: '1' });
  assert.equal(second.status, 200);

  const count = db.prepare('SELECT COUNT(*) AS c FROM attendance').get().c;
  assert.equal(count, 1);
  db.close();
});

test('POST /api/attendance/mark rejects a roll number from a different section', async () => {
  const db = createDb(':memory:');
  seed(db);
  db.prepare("INSERT INTO sessions (section, max_marks, status) VALUES ('A1', 10, 'active')").run();
  const app = createApp(db);

  const res = await request(app).post('/api/attendance/mark').send({ roll_number: '2' });
  assert.equal(res.status, 409);
  db.close();
});

test('POST /api/attendance/mark rejects an unknown roll number', async () => {
  const db = createDb(':memory:');
  seed(db);
  db.prepare("INSERT INTO sessions (section, max_marks, status) VALUES ('A1', 10, 'active')").run();
  const app = createApp(db);

  const res = await request(app).post('/api/attendance/mark').send({ roll_number: '999' });
  assert.equal(res.status, 404);
  db.close();
});
