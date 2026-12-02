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

test('GET /api/students requires auth', async () => {
  const db = createDb(':memory:');
  const app = createApp(db);
  const res = await request(app).get('/api/students');
  assert.equal(res.status, 401);
  db.close();
});

test('POST /api/students adds a student, GET /api/students?section filters it', async () => {
  const db = createDb(':memory:');
  const app = createApp(db);
  const agent = await loggedInAgent(app);

  const addRes = await agent.post('/api/students').send({ roll_number: '21', name: 'Alice', section: 'A1' });
  assert.equal(addRes.status, 201);

  const listRes = await agent.get('/api/students?section=A1');
  assert.equal(listRes.status, 200);
  assert.equal(listRes.body.length, 1);
  assert.equal(listRes.body[0].roll_number, '21');
  db.close();
});

test('POST /api/students rejects duplicate roll numbers', async () => {
  const db = createDb(':memory:');
  const app = createApp(db);
  const agent = await loggedInAgent(app);

  await agent.post('/api/students').send({ roll_number: '21', name: 'Alice', section: 'A1' });
  const dupRes = await agent.post('/api/students').send({ roll_number: '21', name: 'Alice Two', section: 'A1' });
  assert.equal(dupRes.status, 409);
  db.close();
});

test('POST /api/students rejects an invalid section', async () => {
  const db = createDb(':memory:');
  const app = createApp(db);
  const agent = await loggedInAgent(app);

  const res = await agent.post('/api/students').send({ roll_number: '21', name: 'Alice', section: 'Z9' });
  assert.equal(res.status, 400);
  db.close();
});

test('POST /api/students/bulk imports a list and skips duplicates', async () => {
  const db = createDb(':memory:');
  const app = createApp(db);
  const agent = await loggedInAgent(app);

  const students = [
    { roll_number: '1', name: 'A', section: 'B1' },
    { roll_number: '2', name: 'B', section: 'B1' },
  ];
  const first = await agent.post('/api/students/bulk').send({ students });
  assert.equal(first.status, 201);
  assert.equal(first.body.inserted, 2);

  const second = await agent.post('/api/students/bulk').send({ students });
  assert.equal(second.body.inserted, 0);
  assert.equal(second.body.skipped, 2);
  db.close();
});
