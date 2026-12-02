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

function seedStudent(db) {
  db.prepare('INSERT INTO students (roll_number, name, section) VALUES (?, ?, ?)').run('1', 'Alice', 'A1');
}

const sampleQuestions = [
  { question: 'Q1', options: ['A', 'B'], answer: 0, marks: 2 },
  { question: 'Q2', options: ['A', 'B', 'C'], answer: 2, marks: 3 },
];

test('POST /api/exams creates an exam and returns a share token', async () => {
  const db = createDb(':memory:');
  const app = createApp(db);
  const agent = await loggedInAgent(app);

  const res = await agent.post('/api/exams').send({ title: 'Quiz 1', questions: sampleQuestions });
  assert.equal(res.status, 201);
  assert.ok(res.body.share_token);
  db.close();
});

test('POST /api/exams rejects invalid questions', async () => {
  const db = createDb(':memory:');
  const app = createApp(db);
  const agent = await loggedInAgent(app);

  const res = await agent.post('/api/exams').send({ title: 'Bad Quiz', questions: [] });
  assert.equal(res.status, 400);
  db.close();
});

test('GET /api/exams/:token returns questions without the answer key', async () => {
  const db = createDb(':memory:');
  const app = createApp(db);
  const agent = await loggedInAgent(app);

  const create = await agent.post('/api/exams').send({ title: 'Quiz 1', questions: sampleQuestions });
  const res = await request(app).get(`/api/exams/${create.body.share_token}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.questions[0].answer, undefined);
  db.close();
});

test('POST /api/exams/:token/submit grades correctly and stores the submission', async () => {
  const db = createDb(':memory:');
  seedStudent(db);
  const app = createApp(db);
  const agent = await loggedInAgent(app);

  const create = await agent.post('/api/exams').send({ title: 'Quiz 1', questions: sampleQuestions });
  const res = await request(app)
    .post(`/api/exams/${create.body.share_token}/submit`)
    .send({ roll_number: '1', answers: [0, 2] });
  assert.equal(res.status, 200);
  assert.equal(res.body.score, 5);
  assert.equal(res.body.max_score, 5);
  db.close();
});

test('POST /api/exams/:token/submit rejects a second submission from the same student', async () => {
  const db = createDb(':memory:');
  seedStudent(db);
  const app = createApp(db);
  const agent = await loggedInAgent(app);

  const create = await agent.post('/api/exams').send({ title: 'Quiz 1', questions: sampleQuestions });
  await request(app).post(`/api/exams/${create.body.share_token}/submit`).send({ roll_number: '1', answers: [0, 2] });
  const second = await request(app).post(`/api/exams/${create.body.share_token}/submit`).send({ roll_number: '1', answers: [1, 1] });
  assert.equal(second.status, 409);
  db.close();
});

test('GET /api/exams/:id/submissions lists graded submissions', async () => {
  const db = createDb(':memory:');
  seedStudent(db);
  const app = createApp(db);
  const agent = await loggedInAgent(app);

  const create = await agent.post('/api/exams').send({ title: 'Quiz 1', questions: sampleQuestions });
  await request(app).post(`/api/exams/${create.body.share_token}/submit`).send({ roll_number: '1', answers: [0, 2] });

  const res = await agent.get(`/api/exams/${create.body.id}/submissions`);
  assert.equal(res.body.length, 1);
  assert.equal(res.body[0].score, 5);
  db.close();
});
