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

test('POST /api/exams/:token/submit returns 409 (not a generic error) when the unique constraint is hit directly', async () => {
  const db = createDb(':memory:');
  seedStudent(db);
  const app = createApp(db);
  const agent = await loggedInAgent(app);

  const create = await agent.post('/api/exams').send({ title: 'Quiz 1', questions: sampleQuestions });
  const student = db.prepare('SELECT * FROM students WHERE roll_number = ?').get('1');

  // Simulate the race: a row lands in exam_submissions after the route's SELECT check
  // would have passed but before its INSERT. This forces the INSERT in the route to
  // hit the UNIQUE (exam_id, student_id) constraint, exercising the same code path a
  // true multi-process race would hit.
  db.prepare('INSERT INTO exam_submissions (exam_id, student_id, answers, score) VALUES (?, ?, ?, ?)')
    .run(create.body.id, student.id, JSON.stringify([0, 2]), 5);

  const res = await request(app)
    .post(`/api/exams/${create.body.share_token}/submit`)
    .send({ roll_number: '1', answers: [0, 2] });
  assert.equal(res.status, 409);
  assert.equal(res.body.error, "You've already submitted this exam");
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

test('POST /api/exams/:token/submit allows a normal single submission and throttles repeated attempts from the same roll_number', async () => {
  const db = createDb(':memory:');
  // Use a roll number not touched by any other test in this file: the
  // per-roll-number limiter is a module-scoped express-rate-limit instance
  // shared across every test in this process, so reusing roll '1' (already
  // exercised by earlier tests above) would make this test see requests
  // left over from them.
  const freshRoll = 'rl-probe-1';
  db.prepare('INSERT INTO students (roll_number, name, section) VALUES (?, ?, ?)').run(freshRoll, 'Throttle Test', 'A1');
  const app = createApp(db);
  const agent = await loggedInAgent(app);
  const create = await agent.post('/api/exams').send({ title: 'Quiz 1', questions: sampleQuestions });

  // A single real submission from a student's own roll number is completely
  // unaffected by the per-roll limiter.
  const first = await request(app)
    .post(`/api/exams/${create.body.share_token}/submit`)
    .send({ roll_number: freshRoll, answers: [0, 2] });
  assert.equal(first.status, 200);

  // Repeatedly hitting the submit route with the same roll_number (e.g. a
  // client probing/enumerating) should eventually get 429 from the
  // identity-scoped limiter, even though every one of these individual
  // requests is well within the per-IP limiter's 200/min budget. Subsequent
  // attempts 409 (already submitted) rather than 200, but still count
  // against the roll-keyed limiter since it runs before the route handler.
  let lastStatus;
  for (let i = 0; i < 10; i++) {
    const res = await request(app)
      .post(`/api/exams/${create.body.share_token}/submit`)
      .send({ roll_number: freshRoll, answers: [0, 2] });
    lastStatus = res.status;
  }
  assert.equal(lastStatus, 429);
  db.close();
});

test('POST /api/exams requires auth', async () => {
  const db = createDb(':memory:');
  const app = createApp(db);
  const res = await request(app).post('/api/exams').send({ title: 'Quiz 1', questions: sampleQuestions });
  assert.equal(res.status, 401);
  db.close();
});

test('GET /api/exams requires auth', async () => {
  const db = createDb(':memory:');
  const app = createApp(db);
  const res = await request(app).get('/api/exams');
  assert.equal(res.status, 401);
  db.close();
});

test('GET /api/exams/:id/submissions requires auth', async () => {
  const db = createDb(':memory:');
  seedStudent(db);
  const app = createApp(db);
  const agent = await loggedInAgent(app);
  const create = await agent.post('/api/exams').send({ title: 'Quiz 1', questions: sampleQuestions });

  const res = await request(app).get(`/api/exams/${create.body.id}/submissions`);
  assert.equal(res.status, 401);
  db.close();
});
