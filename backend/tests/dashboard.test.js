process.env.ADMIN_USERNAME = 'prof';
process.env.ADMIN_PASSWORD = 'secret123';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createDb } = require('../src/db');
const { createApp } = require('../src/app');

test('GET /api/dashboard aggregates attendance and exam totals per student', async () => {
  const db = createDb(':memory:');
  const app = createApp(db);
  const agent = request.agent(app);
  await agent.post('/api/login').send({ username: 'prof', password: 'secret123' });

  // Two students in A1, one session, one present.
  db.prepare("INSERT INTO students (roll_number, name, section) VALUES ('1','Alice','A1')").run();
  db.prepare("INSERT INTO students (roll_number, name, section) VALUES ('2','Bob','A1')").run();
  const sessionId = db.prepare("INSERT INTO sessions (section, max_marks, status) VALUES ('A1', 10, 'closed')").run().lastInsertRowid;
  const alice = db.prepare("SELECT id FROM students WHERE roll_number = '1'").get();
  db.prepare('INSERT INTO attendance (session_id, student_id) VALUES (?, ?)').run(sessionId, alice.id);

  // One exam worth 5 marks total, Alice scores 5.
  const questions = JSON.stringify([{ question: 'Q1', options: ['A', 'B'], answer: 0, marks: 5 }]);
  db.prepare("INSERT INTO exams (title, questions, share_token) VALUES ('Quiz', ?, 'tok1')").run(questions);
  const exam = db.prepare("SELECT id FROM exams WHERE share_token = 'tok1'").get();
  db.prepare('INSERT INTO exam_submissions (exam_id, student_id, answers, score) VALUES (?, ?, ?, ?)')
    .run(exam.id, alice.id, '[0]', 5);

  const res = await agent.get('/api/dashboard?section=A1');
  assert.equal(res.status, 200);

  const aliceRow = res.body.find((r) => r.roll_number === '1');
  const bobRow = res.body.find((r) => r.roll_number === '2');

  assert.equal(aliceRow.sessions_present, 1);
  assert.equal(aliceRow.sessions_total, 1);
  assert.equal(aliceRow.attendance_pct, 100);
  assert.equal(aliceRow.total_score, 5);
  assert.equal(aliceRow.total_possible, 5);

  assert.equal(bobRow.sessions_present, 0);
  assert.equal(bobRow.attendance_pct, 0);
  assert.equal(bobRow.total_score, 0);

  db.close();
});

test('GET /api/dashboard requires auth', async () => {
  const db = createDb(':memory:');
  const app = createApp(db);
  const res = await request(app).get('/api/dashboard');
  assert.equal(res.status, 401);
  db.close();
});
