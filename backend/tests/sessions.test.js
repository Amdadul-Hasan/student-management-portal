process.env.ADMIN_USERNAME = 'prof';
process.env.ADMIN_PASSWORD = 'secret123';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createDb } = require('../src/db');
const { createApp } = require('../src/app');

async function loggedInAgent(app) {
  const agent = request.agent(app);
  await agent.post('/api/login').send({ username: 'prof', password: 'secret123' });
  return agent;
}

function seedStudents(db) {
  const insert = db.prepare('INSERT INTO students (roll_number, name, section) VALUES (?, ?, ?)');
  insert.run('1', 'Alice', 'A1');
  insert.run('2', 'Bob', 'A1');
}

test('POST /api/sessions starts an active session', async () => {
  const db = createDb(':memory:');
  seedStudents(db);
  const app = createApp(db);
  const agent = await loggedInAgent(app);

  const res = await agent.post('/api/sessions').send({ section: 'A1', max_marks: 10 });
  assert.equal(res.status, 201);
  assert.equal(res.body.status, 'active');
  db.close();
});

test('POST /api/sessions rejects a second active session', async () => {
  const db = createDb(':memory:');
  seedStudents(db);
  const app = createApp(db);
  const agent = await loggedInAgent(app);

  await agent.post('/api/sessions').send({ section: 'A1', max_marks: 10 });
  const second = await agent.post('/api/sessions').send({ section: 'A2', max_marks: 10 });
  assert.equal(second.status, 409);
  db.close();
});

test('PATCH /api/sessions/:id/close closes the active session, allowing a new one', async () => {
  const db = createDb(':memory:');
  seedStudents(db);
  const app = createApp(db);
  const agent = await loggedInAgent(app);

  const start = await agent.post('/api/sessions').send({ section: 'A1', max_marks: 10 });
  const close = await agent.patch(`/api/sessions/${start.body.id}/close`);
  assert.equal(close.status, 200);

  const second = await agent.post('/api/sessions').send({ section: 'A2', max_marks: 10 });
  assert.equal(second.status, 201);
  db.close();
});

test('GET /api/sessions/:id reports present and absent roll numbers', async () => {
  const db = createDb(':memory:');
  seedStudents(db);
  const app = createApp(db);
  const agent = await loggedInAgent(app);

  const start = await agent.post('/api/sessions').send({ section: 'A1', max_marks: 10 });
  const student = db.prepare('SELECT * FROM students WHERE roll_number = ?').get('1');
  db.prepare('INSERT INTO attendance (session_id, student_id) VALUES (?, ?)').run(start.body.id, student.id);

  const res = await agent.get(`/api/sessions/${start.body.id}`);
  assert.deepEqual(res.body.present, ['1']);
  assert.deepEqual(res.body.absent, ['2']);
  db.close();
});

test('GET /api/sessions lists history with present/total counts', async () => {
  const db = createDb(':memory:');
  seedStudents(db);
  const app = createApp(db);
  const agent = await loggedInAgent(app);

  await agent.post('/api/sessions').send({ section: 'A1', max_marks: 10 });
  const res = await agent.get('/api/sessions');
  assert.equal(res.body.length, 1);
  assert.equal(res.body[0].total_students, 2);
  assert.equal(res.body[0].present_count, 0);
  db.close();
});

test('POST /api/sessions requires auth', async () => {
  const db = createDb(':memory:');
  const app = createApp(db);
  const res = await request(app).post('/api/sessions').send({ section: 'A1', max_marks: 10 });
  assert.equal(res.status, 401);
  db.close();
});

test('GET /api/sessions requires auth', async () => {
  const db = createDb(':memory:');
  const app = createApp(db);
  const res = await request(app).get('/api/sessions');
  assert.equal(res.status, 401);
  db.close();
});
