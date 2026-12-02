# Student Management Portal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the MVP student management portal — public attendance marking, public auto-graded MCQ exams, and an instructor dashboard — per the approved spec.

**Architecture:** React (Vite) SPA talking to a Node/Express REST API backed by SQLite (`better-sqlite3`). Backend and frontend are separate npm projects (`backend/`, `frontend/`) at the repo root. Single hardcoded instructor login via `.env`-based credentials and an httpOnly session cookie; all student-facing pages require no login, only a roll number.

**Tech Stack:** Node.js 20, Express, better-sqlite3, express-session, express-rate-limit, dotenv; React 18, Vite, react-router-dom. Backend tests use Node's built-in `node:test` + `supertest`. No frontend automated tests in this MVP — frontend tasks are verified by running the dev server and checking the page manually, per the spec's testing section.

**Spec:** `docs/superpowers/specs/2026-12-02-student-management-portal-design.md`

## Global Constraints

- Lab sections are restricted to exactly: `A1`, `A2`, `B1`, `B2`, `C1`, `C2` (spec §3).
- At most one `sessions` row may have `status = 'active'` at a time, enforced in application logic, not just a DB constraint (spec §3, §5).
- MCQ questions are single-choice only, no partial credit — `marks` awarded in full or not at all (spec §4, §9).
- Auth is a single hardcoded instructor account from `.env` (`ADMIN_USERNAME`, `ADMIN_PASSWORD`); no student accounts, no password reset, no multi-admin (spec §2, §9).
- No multi-semester/historical tracking in this MVP — the DB holds whichever students/sessions/exams currently exist (spec §9).
- The two public POST endpoints (`/api/attendance/mark`, `/api/exams/:token/submit`) must be rate-limited per IP (spec §7).
- Exam submissions and attendance marks are idempotent / duplicate-safe per spec §5 and §7 (re-marking attendance is a no-op success; a second exam submission is rejected, not re-graded).

---

## Task 1: Backend scaffold, SQLite schema, health check

**Files:**
- Create: `.gitignore`
- Create: `backend/package.json`
- Create: `backend/.env.example`
- Create: `backend/src/lib/sections.js`
- Create: `backend/src/schema.sql`
- Create: `backend/src/db.js`
- Create: `backend/src/app.js`
- Create: `backend/src/server.js`
- Test: `backend/tests/db.test.js`
- Test: `backend/tests/app.test.js`

**Interfaces:**
- Produces: `createDb(dbPath: string) -> Database` (better-sqlite3 instance) from `backend/src/db.js`
- Produces: `createApp(db: Database) -> ExpressApp` from `backend/src/app.js`
- Produces: `SECTIONS = ['A1','A2','B1','B2','C1','C2']` from `backend/src/lib/sections.js`
- Produces: tables `students`, `sessions`, `attendance`, `exams`, `exam_submissions` exactly as in spec §3

- [ ] **Step 1: Initialize git and root .gitignore**

```bash
git init
```

Create `.gitignore`:
```
node_modules/
backend/data.sqlite
backend/data.sqlite-*
.env
frontend/dist/
```

```bash
git add .gitignore docs
git commit -m "chore: initialize repo with design spec and implementation plan"
```

- [ ] **Step 2: Create backend package.json and install dependencies**

Create `backend/package.json`:
```json
{
  "name": "portal-backend",
  "version": "1.0.0",
  "private": true,
  "type": "commonjs",
  "scripts": {
    "start": "node src/server.js",
    "test": "node --test tests/",
    "seed:demo": "node scripts/seed-demo.js"
  },
  "dependencies": {
    "better-sqlite3": "^11.3.0",
    "dotenv": "^16.4.5",
    "express": "^4.19.2",
    "express-rate-limit": "^7.4.0",
    "express-session": "^1.18.0"
  },
  "devDependencies": {
    "supertest": "^7.0.0"
  }
}
```

Run: `cd backend && npm install`

- [ ] **Step 3: Create the sections constant**

Create `backend/src/lib/sections.js`:
```js
const SECTIONS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

module.exports = { SECTIONS };
```

(No dedicated test — this is a static constant exercised indirectly by every later test that uses it.)

- [ ] **Step 4: Write the failing schema test**

Create `backend/tests/db.test.js`:
```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { createDb } = require('../src/db');

test('creates all expected tables', () => {
  const db = createDb(':memory:');
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r => r.name);
  for (const t of ['students', 'sessions', 'attendance', 'exams', 'exam_submissions']) {
    assert.ok(tables.includes(t), `missing table ${t}`);
  }
  db.close();
});
```

Run: `cd backend && npm test`
Expected: FAIL with "Cannot find module '../src/db'"

- [ ] **Step 5: Implement the schema and db module**

Create `backend/src/schema.sql`:
```sql
CREATE TABLE IF NOT EXISTS students (
  id INTEGER PRIMARY KEY,
  roll_number TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  section TEXT NOT NULL CHECK (section IN ('A1','A2','B1','B2','C1','C2'))
);

CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY,
  section TEXT NOT NULL CHECK (section IN ('A1','A2','B1','B2','C1','C2')),
  max_marks INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active','closed')) DEFAULT 'active',
  started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  closed_at DATETIME
);

CREATE TABLE IF NOT EXISTS attendance (
  id INTEGER PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  student_id INTEGER NOT NULL REFERENCES students(id),
  marked_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (session_id, student_id)
);

CREATE TABLE IF NOT EXISTS exams (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  questions TEXT NOT NULL,
  share_token TEXT NOT NULL UNIQUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS exam_submissions (
  id INTEGER PRIMARY KEY,
  exam_id INTEGER NOT NULL REFERENCES exams(id),
  student_id INTEGER NOT NULL REFERENCES students(id),
  answers TEXT NOT NULL,
  score REAL NOT NULL,
  submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (exam_id, student_id)
);
```

Create `backend/src/db.js`:
```js
const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

function createDb(dbPath) {
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  db.exec(schema);
  return db;
}

module.exports = { createDb };
```

Run: `cd backend && npm test`
Expected: PASS

- [ ] **Step 6: Write the failing health check test**

Create `backend/tests/app.test.js`:
```js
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
```

Run: `cd backend && npm test`
Expected: FAIL with "Cannot find module '../src/app'"

- [ ] **Step 7: Implement app.js and server.js**

Create `backend/src/app.js`:
```js
const express = require('express');
const session = require('express-session');

function createApp(db) {
  const app = express();
  app.use(express.json());
  app.use(session({
    secret: process.env.SESSION_SECRET || 'dev-secret-change-me',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    },
  }));

  app.get('/api/health', (req, res) => res.json({ ok: true }));

  return app;
}

module.exports = { createApp };
```

Create `backend/.env.example`:
```
PORT=4000
ADMIN_USERNAME=instructor
ADMIN_PASSWORD=change-me
SESSION_SECRET=change-me-too
DB_PATH=./data.sqlite
NODE_ENV=development
```

Create `backend/src/server.js`:
```js
require('dotenv').config();
const path = require('path');
const { createDb } = require('./db');
const { createApp } = require('./app');

const dbPath = process.env.DB_PATH
  ? path.resolve(__dirname, '..', process.env.DB_PATH)
  : path.join(__dirname, '..', 'data.sqlite');

const db = createDb(dbPath);
const app = createApp(db);
const port = process.env.PORT || 4000;

app.listen(port, () => console.log(`API listening on ${port}`));
```

Run: `cd backend && npm test`
Expected: PASS (both tests)

- [ ] **Step 8: Commit**

```bash
git add backend/package.json backend/.env.example backend/src backend/tests
git commit -m "feat: backend scaffold with SQLite schema and health check"
```

---

## Task 2: Auth (login/logout/session)

**Files:**
- Create: `backend/src/middleware/auth.js`
- Create: `backend/src/routes/auth.js`
- Modify: `backend/src/app.js` (mount auth routes)
- Test: `backend/tests/auth.test.js`

**Interfaces:**
- Consumes: `createDb`, `createApp` from Task 1
- Produces: `requireAuth(req, res, next)` middleware from `backend/src/middleware/auth.js`
- Produces: routes `POST /api/login`, `POST /api/logout`, `GET /api/me`

- [ ] **Step 1: Write the failing auth tests**

Create `backend/tests/auth.test.js`:
```js
process.env.ADMIN_USERNAME = 'prof';
process.env.ADMIN_PASSWORD = 'secret123';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createDb } = require('../src/db');
const { createApp } = require('../src/app');

test('login with correct credentials succeeds and sets session', async () => {
  const db = createDb(':memory:');
  const app = createApp(db);
  const agent = request.agent(app);

  const loginRes = await agent.post('/api/login').send({ username: 'prof', password: 'secret123' });
  assert.equal(loginRes.status, 200);

  const meRes = await agent.get('/api/me');
  assert.equal(meRes.body.isAdmin, true);
  db.close();
});

test('login with wrong password fails', async () => {
  const db = createDb(':memory:');
  const app = createApp(db);
  const res = await request(app).post('/api/login').send({ username: 'prof', password: 'wrong' });
  assert.equal(res.status, 401);
  db.close();
});

test('GET /api/me without login reports isAdmin false', async () => {
  const db = createDb(':memory:');
  const app = createApp(db);
  const res = await request(app).get('/api/me');
  assert.equal(res.body.isAdmin, false);
  db.close();
});

test('logout clears the session', async () => {
  const db = createDb(':memory:');
  const app = createApp(db);
  const agent = request.agent(app);
  await agent.post('/api/login').send({ username: 'prof', password: 'secret123' });
  await agent.post('/api/logout');
  const meRes = await agent.get('/api/me');
  assert.equal(meRes.body.isAdmin, false);
  db.close();
});
```

Run: `cd backend && npm test`
Expected: FAIL with "Cannot find module '../src/routes/auth'" (once routes are referenced) — for now it fails because `/api/login` returns 404.

- [ ] **Step 2: Implement the auth middleware and routes**

Create `backend/src/middleware/auth.js`:
```js
function requireAuth(req, res, next) {
  if (req.session && req.session.isAdmin) return next();
  return res.status(401).json({ error: 'Not authenticated' });
}

module.exports = { requireAuth };
```

Create `backend/src/routes/auth.js`:
```js
const express = require('express');
const crypto = require('crypto');

function timingSafeEqual(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

module.exports = function authRoutes() {
  const router = express.Router();

  router.post('/login', (req, res) => {
    const { username, password } = req.body || {};
    const expectedUser = process.env.ADMIN_USERNAME || '';
    const expectedPass = process.env.ADMIN_PASSWORD || '';
    const validUser = typeof username === 'string' && timingSafeEqual(username, expectedUser);
    const validPass = typeof password === 'string' && timingSafeEqual(password, expectedPass);
    if (!validUser || !validPass) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    req.session.isAdmin = true;
    res.json({ ok: true });
  });

  router.post('/logout', (req, res) => {
    req.session.destroy(() => res.json({ ok: true }));
  });

  router.get('/me', (req, res) => {
    res.json({ isAdmin: !!(req.session && req.session.isAdmin) });
  });

  return router;
};
```

- [ ] **Step 3: Mount the auth routes in app.js**

Modify `backend/src/app.js` — add after the `/api/health` route:
```js
  app.use('/api', require('./routes/auth')());
```

- [ ] **Step 4: Run tests and verify they pass**

Run: `cd backend && npm test`
Expected: PASS (all auth tests plus Task 1 tests)

- [ ] **Step 5: Commit**

```bash
git add backend/src/middleware backend/src/routes/auth.js backend/src/app.js backend/tests/auth.test.js
git commit -m "feat: instructor login/logout via hardcoded env credentials"
```

---

## Task 3: Students API

**Files:**
- Create: `backend/src/routes/students.js`
- Modify: `backend/src/app.js` (mount students routes)
- Test: `backend/tests/students.test.js`

**Interfaces:**
- Consumes: `requireAuth` from Task 2, `SECTIONS` from Task 1
- Produces: routes `GET /api/students`, `POST /api/students`, `POST /api/students/bulk` (all requireAuth)

- [ ] **Step 1: Write the failing tests**

Create `backend/tests/students.test.js`:
```js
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
```

Run: `cd backend && npm test`
Expected: FAIL (routes don't exist yet — 404s instead of expected statuses)

- [ ] **Step 2: Implement the students routes**

Create `backend/src/routes/students.js`:
```js
const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { SECTIONS } = require('../lib/sections');

module.exports = function studentsRoutes(db) {
  const router = express.Router();

  router.get('/students', requireAuth, (req, res) => {
    const { section } = req.query;
    const rows = section
      ? db.prepare('SELECT * FROM students WHERE section = ? ORDER BY roll_number').all(section)
      : db.prepare('SELECT * FROM students ORDER BY section, roll_number').all();
    res.json(rows);
  });

  router.post('/students', requireAuth, (req, res) => {
    const { roll_number, name, section } = req.body || {};
    if (!roll_number || !name || !SECTIONS.includes(section)) {
      return res.status(400).json({ error: 'roll_number, name, and a valid section are required' });
    }
    try {
      const info = db.prepare('INSERT INTO students (roll_number, name, section) VALUES (?, ?, ?)')
        .run(String(roll_number), name, section);
      res.status(201).json({ id: info.lastInsertRowid, roll_number: String(roll_number), name, section });
    } catch (err) {
      if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
        return res.status(409).json({ error: `Roll number ${roll_number} already exists` });
      }
      throw err;
    }
  });

  router.post('/students/bulk', requireAuth, (req, res) => {
    const { students } = req.body || {};
    if (!Array.isArray(students) || students.length === 0) {
      return res.status(400).json({ error: 'students must be a non-empty array' });
    }
    for (let i = 0; i < students.length; i++) {
      const s = students[i];
      if (!s || !s.roll_number || !s.name || !SECTIONS.includes(s.section)) {
        return res.status(400).json({ error: `Student ${i}: roll_number, name, and a valid section are required` });
      }
    }
    const insert = db.prepare('INSERT OR IGNORE INTO students (roll_number, name, section) VALUES (?, ?, ?)');
    const insertMany = db.transaction((list) => {
      let inserted = 0;
      for (const s of list) {
        const info = insert.run(String(s.roll_number), s.name, s.section);
        if (info.changes > 0) inserted++;
      }
      return inserted;
    });
    const inserted = insertMany(students);
    res.status(201).json({ inserted, skipped: students.length - inserted });
  });

  return router;
};
```

- [ ] **Step 3: Mount the students routes in app.js**

Modify `backend/src/app.js` — add after the auth routes line:
```js
  app.use('/api', require('./routes/students')(db));
```

- [ ] **Step 4: Run tests and verify they pass**

Run: `cd backend && npm test`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add backend/src/routes/students.js backend/src/app.js backend/tests/students.test.js
git commit -m "feat: students roster API with single and bulk add"
```

---

## Task 4: MCQ grading and validation library

**Files:**
- Create: `backend/src/lib/grading.js`
- Test: `backend/tests/grading.test.js`

**Interfaces:**
- Produces: `validateQuestions(questions) -> { valid: boolean, error?: string }`
- Produces: `gradeSubmission(questions, answers) -> { score: number, maxScore: number }`

This task has no Express/db dependency — pure functions, unit tested directly.

- [ ] **Step 1: Write the failing tests**

Create `backend/tests/grading.test.js`:
```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateQuestions, gradeSubmission } = require('../src/lib/grading');

test('validateQuestions accepts a well-formed question set', () => {
  const result = validateQuestions([
    { question: 'Q1', options: ['A', 'B'], answer: 0, marks: 2 },
  ]);
  assert.equal(result.valid, true);
});

test('validateQuestions rejects an empty array', () => {
  const result = validateQuestions([]);
  assert.equal(result.valid, false);
});

test('validateQuestions rejects a question missing options', () => {
  const result = validateQuestions([{ question: 'Q1', answer: 0, marks: 2 }]);
  assert.equal(result.valid, false);
  assert.match(result.error, /options/);
});

test('validateQuestions rejects an out-of-range answer index', () => {
  const result = validateQuestions([{ question: 'Q1', options: ['A', 'B'], answer: 5, marks: 2 }]);
  assert.equal(result.valid, false);
});

test('validateQuestions rejects non-positive marks', () => {
  const result = validateQuestions([{ question: 'Q1', options: ['A', 'B'], answer: 0, marks: 0 }]);
  assert.equal(result.valid, false);
});

test('gradeSubmission awards full marks for correct answers only', () => {
  const questions = [
    { question: 'Q1', options: ['A', 'B'], answer: 0, marks: 2 },
    { question: 'Q2', options: ['A', 'B', 'C'], answer: 2, marks: 3 },
  ];
  const { score, maxScore } = gradeSubmission(questions, [0, 2]);
  assert.equal(score, 5);
  assert.equal(maxScore, 5);
});

test('gradeSubmission gives zero credit for wrong or missing answers', () => {
  const questions = [
    { question: 'Q1', options: ['A', 'B'], answer: 0, marks: 2 },
    { question: 'Q2', options: ['A', 'B', 'C'], answer: 2, marks: 3 },
  ];
  const { score, maxScore } = gradeSubmission(questions, [1]);
  assert.equal(score, 0);
  assert.equal(maxScore, 5);
});

test('gradeSubmission handles a completely empty answers array', () => {
  const questions = [{ question: 'Q1', options: ['A', 'B'], answer: 0, marks: 2 }];
  const { score, maxScore } = gradeSubmission(questions, []);
  assert.equal(score, 0);
  assert.equal(maxScore, 2);
});
```

Run: `cd backend && npm test`
Expected: FAIL with "Cannot find module '../src/lib/grading'"

- [ ] **Step 2: Implement the grading library**

Create `backend/src/lib/grading.js`:
```js
function validateQuestions(questions) {
  if (!Array.isArray(questions) || questions.length === 0) {
    return { valid: false, error: 'questions must be a non-empty array' };
  }
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    if (!q || typeof q.question !== 'string' || q.question.trim() === '') {
      return { valid: false, error: `Question ${i}: "question" must be a non-empty string` };
    }
    if (!Array.isArray(q.options) || q.options.length < 2 || !q.options.every((o) => typeof o === 'string')) {
      return { valid: false, error: `Question ${i}: "options" must be an array of at least 2 strings` };
    }
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) {
      return { valid: false, error: `Question ${i}: "answer" must be a valid option index` };
    }
    if (typeof q.marks !== 'number' || q.marks <= 0) {
      return { valid: false, error: `Question ${i}: "marks" must be a positive number` };
    }
  }
  return { valid: true };
}

function gradeSubmission(questions, answers) {
  let score = 0;
  let maxScore = 0;
  for (let i = 0; i < questions.length; i++) {
    maxScore += questions[i].marks;
    const given = Array.isArray(answers) ? answers[i] : undefined;
    if (given === questions[i].answer) {
      score += questions[i].marks;
    }
  }
  return { score, maxScore };
}

module.exports = { validateQuestions, gradeSubmission };
```

- [ ] **Step 3: Run tests and verify they pass**

Run: `cd backend && npm test`
Expected: PASS

- [ ] **Step 4: Commit**

```bash
git add backend/src/lib/grading.js backend/tests/grading.test.js
git commit -m "feat: MCQ validation and grading library"
```

---

## Task 5: Sessions API

**Files:**
- Create: `backend/src/routes/sessions.js`
- Modify: `backend/src/app.js` (mount sessions routes)
- Test: `backend/tests/sessions.test.js`

**Interfaces:**
- Consumes: `requireAuth` from Task 2, `SECTIONS` from Task 1
- Produces: routes `POST /api/sessions`, `PATCH /api/sessions/:id/close`, `GET /api/sessions`, `GET /api/sessions/:id` (all requireAuth)

- [ ] **Step 1: Write the failing tests**

Create `backend/tests/sessions.test.js`:
```js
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
```

Run: `cd backend && npm test`
Expected: FAIL (404s on the new routes)

- [ ] **Step 2: Implement the sessions routes**

Create `backend/src/routes/sessions.js`:
```js
const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { SECTIONS } = require('../lib/sections');

module.exports = function sessionsRoutes(db) {
  const router = express.Router();

  router.post('/sessions', requireAuth, (req, res) => {
    const { section, max_marks } = req.body || {};
    if (!SECTIONS.includes(section) || !Number.isFinite(max_marks) || max_marks <= 0) {
      return res.status(400).json({ error: 'A valid section and a positive max_marks are required' });
    }
    const active = db.prepare("SELECT id FROM sessions WHERE status = 'active'").get();
    if (active) {
      return res.status(409).json({ error: 'A session is already active. Close it before starting a new one.' });
    }
    const info = db.prepare("INSERT INTO sessions (section, max_marks, status) VALUES (?, ?, 'active')").run(section, max_marks);
    res.status(201).json({ id: info.lastInsertRowid, section, max_marks, status: 'active' });
  });

  router.patch('/sessions/:id/close', requireAuth, (req, res) => {
    const info = db.prepare("UPDATE sessions SET status = 'closed', closed_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'active'")
      .run(req.params.id);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'No active session with that id' });
    }
    res.json({ ok: true });
  });

  router.get('/sessions', requireAuth, (req, res) => {
    const sessions = db.prepare('SELECT * FROM sessions ORDER BY started_at DESC').all();
    const withCounts = sessions.map((s) => {
      const presentCount = db.prepare('SELECT COUNT(*) AS c FROM attendance WHERE session_id = ?').get(s.id).c;
      const totalStudents = db.prepare('SELECT COUNT(*) AS c FROM students WHERE section = ?').get(s.section).c;
      return { ...s, present_count: presentCount, total_students: totalStudents };
    });
    res.json(withCounts);
  });

  router.get('/sessions/:id', requireAuth, (req, res) => {
    const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(req.params.id);
    if (!session) return res.status(404).json({ error: 'Session not found' });
    const students = db.prepare('SELECT * FROM students WHERE section = ? ORDER BY roll_number').all(session.section);
    const presentIds = new Set(
      db.prepare('SELECT student_id FROM attendance WHERE session_id = ?').all(session.id).map((r) => r.student_id)
    );
    const present = students.filter((s) => presentIds.has(s.id)).map((s) => s.roll_number);
    const absent = students.filter((s) => !presentIds.has(s.id)).map((s) => s.roll_number);
    res.json({ ...session, present, absent });
  });

  return router;
};
```

- [ ] **Step 3: Mount the sessions routes in app.js**

Modify `backend/src/app.js` — add after the students routes line:
```js
  app.use('/api', require('./routes/sessions')(db));
```

- [ ] **Step 4: Run tests and verify they pass**

Run: `cd backend && npm test`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add backend/src/routes/sessions.js backend/src/app.js backend/tests/sessions.test.js
git commit -m "feat: attendance sessions API with single-active-session invariant"
```

---

## Task 6: Public attendance API

**Files:**
- Create: `backend/src/routes/attendance.js`
- Modify: `backend/src/app.js` (mount attendance routes)
- Test: `backend/tests/attendance.test.js`

**Interfaces:**
- Consumes: `db` tables `sessions`, `students`, `attendance` from Task 1
- Produces: routes `GET /api/attendance/status`, `POST /api/attendance/mark` (public, rate-limited)

- [ ] **Step 1: Write the failing tests**

Create `backend/tests/attendance.test.js`:
```js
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
```

Run: `cd backend && npm test`
Expected: FAIL (404s on the new routes)

- [ ] **Step 2: Implement the public attendance routes**

Create `backend/src/routes/attendance.js`:
```js
const express = require('express');
const rateLimit = require('express-rate-limit');

const attendanceLimiter = rateLimit({ windowMs: 60 * 1000, max: 30 });

module.exports = function attendanceRoutes(db) {
  const router = express.Router();

  router.get('/attendance/status', (req, res) => {
    const session = db.prepare("SELECT * FROM sessions WHERE status = 'active'").get();
    if (!session) return res.json({ active: false });
    res.json({ active: true, section: session.section, max_marks: session.max_marks, started_at: session.started_at });
  });

  router.post('/attendance/mark', attendanceLimiter, (req, res) => {
    const { roll_number } = req.body || {};
    if (!roll_number) return res.status(400).json({ error: 'roll_number is required' });

    const session = db.prepare("SELECT * FROM sessions WHERE status = 'active'").get();
    if (!session) return res.status(409).json({ error: 'No attendance session is currently active' });

    const student = db.prepare('SELECT * FROM students WHERE roll_number = ?').get(String(roll_number));
    if (!student) return res.status(404).json({ error: 'Roll number not found' });
    if (student.section !== session.section) {
      return res.status(409).json({ error: "This roll number isn't in the section currently running" });
    }

    db.prepare('INSERT OR IGNORE INTO attendance (session_id, student_id) VALUES (?, ?)').run(session.id, student.id);
    res.json({ ok: true, roll_number: student.roll_number });
  });

  return router;
};
```

- [ ] **Step 3: Mount the attendance routes in app.js**

Modify `backend/src/app.js` — add after the sessions routes line:
```js
  app.use('/api', require('./routes/attendance')(db));
```

- [ ] **Step 4: Run tests and verify they pass**

Run: `cd backend && npm test`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add backend/src/routes/attendance.js backend/src/app.js backend/tests/attendance.test.js
git commit -m "feat: public attendance status and mark endpoints"
```

---

## Task 7: Exams API (admin create/list/submissions, public fetch/submit)

**Files:**
- Create: `backend/src/lib/token.js`
- Create: `backend/src/routes/exams.js`
- Modify: `backend/src/app.js` (mount exams routes)
- Test: `backend/tests/exams.test.js`

**Interfaces:**
- Consumes: `requireAuth` from Task 2, `validateQuestions`/`gradeSubmission` from Task 4
- Produces: `generateToken() -> string` from `backend/src/lib/token.js`
- Produces: admin routes `POST /api/exams`, `GET /api/exams`, `GET /api/exams/:id/submissions`; public routes `GET /api/exams/:token`, `POST /api/exams/:token/submit`

- [ ] **Step 1: Write the failing tests**

Create `backend/tests/exams.test.js`:
```js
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
```

Run: `cd backend && npm test`
Expected: FAIL (404s on the new routes)

- [ ] **Step 2: Implement the token library and exams routes**

Create `backend/src/lib/token.js`:
```js
const crypto = require('crypto');

function generateToken() {
  return crypto.randomBytes(12).toString('base64url');
}

module.exports = { generateToken };
```

Create `backend/src/routes/exams.js`:
```js
const express = require('express');
const rateLimit = require('express-rate-limit');
const { requireAuth } = require('../middleware/auth');
const { validateQuestions, gradeSubmission } = require('../lib/grading');
const { generateToken } = require('../lib/token');

const submitLimiter = rateLimit({ windowMs: 60 * 1000, max: 10 });

module.exports = function examsRoutes(db) {
  const router = express.Router();

  router.post('/exams', requireAuth, (req, res) => {
    const { title, questions } = req.body || {};
    if (!title || typeof title !== 'string') {
      return res.status(400).json({ error: 'title is required' });
    }
    const result = validateQuestions(questions);
    if (!result.valid) return res.status(400).json({ error: result.error });

    const token = generateToken();
    const info = db.prepare('INSERT INTO exams (title, questions, share_token) VALUES (?, ?, ?)')
      .run(title, JSON.stringify(questions), token);
    res.status(201).json({ id: info.lastInsertRowid, title, share_token: token });
  });

  router.get('/exams', requireAuth, (req, res) => {
    const exams = db.prepare('SELECT id, title, share_token, created_at FROM exams ORDER BY created_at DESC').all();
    const withCounts = exams.map((e) => {
      const count = db.prepare('SELECT COUNT(*) AS c FROM exam_submissions WHERE exam_id = ?').get(e.id).c;
      return { ...e, submission_count: count };
    });
    res.json(withCounts);
  });

  router.get('/exams/:id/submissions', requireAuth, (req, res) => {
    const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(req.params.id);
    if (!exam) return res.status(404).json({ error: 'Exam not found' });
    const rows = db.prepare(
      `SELECT s.roll_number, s.name, es.score, es.submitted_at
       FROM exam_submissions es JOIN students s ON s.id = es.student_id
       WHERE es.exam_id = ? ORDER BY s.roll_number`
    ).all(exam.id);
    res.json(rows);
  });

  router.get('/exams/:token', (req, res) => {
    const exam = db.prepare('SELECT * FROM exams WHERE share_token = ?').get(req.params.token);
    if (!exam) return res.status(404).json({ error: 'Exam not found' });
    const questions = JSON.parse(exam.questions).map((q) => ({ question: q.question, options: q.options, marks: q.marks }));
    res.json({ title: exam.title, questions });
  });

  router.post('/exams/:token/submit', submitLimiter, (req, res) => {
    const { roll_number, answers } = req.body || {};
    const exam = db.prepare('SELECT * FROM exams WHERE share_token = ?').get(req.params.token);
    if (!exam) return res.status(404).json({ error: 'Exam not found' });
    if (!roll_number) return res.status(400).json({ error: 'roll_number is required' });

    const student = db.prepare('SELECT * FROM students WHERE roll_number = ?').get(String(roll_number));
    if (!student) return res.status(404).json({ error: 'Roll number not found' });

    const existing = db.prepare('SELECT id FROM exam_submissions WHERE exam_id = ? AND student_id = ?').get(exam.id, student.id);
    if (existing) return res.status(409).json({ error: "You've already submitted this exam" });

    const questions = JSON.parse(exam.questions);
    const { score, maxScore } = gradeSubmission(questions, answers);

    db.prepare('INSERT INTO exam_submissions (exam_id, student_id, answers, score) VALUES (?, ?, ?, ?)')
      .run(exam.id, student.id, JSON.stringify(answers || []), score);

    res.json({ score, max_score: maxScore });
  });

  return router;
};
```

Note the two admin routes with a fixed third segment (`/exams/:id/submissions`) and the public two-segment routes (`/exams/:token`, `/exams/:token/submit`) don't collide — they have different path shapes, so registration order doesn't matter here.

- [ ] **Step 3: Mount the exams routes in app.js**

Modify `backend/src/app.js` — add after the attendance routes line:
```js
  app.use('/api', require('./routes/exams')(db));
```

- [ ] **Step 4: Run tests and verify they pass**

Run: `cd backend && npm test`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add backend/src/lib/token.js backend/src/routes/exams.js backend/src/app.js backend/tests/exams.test.js
git commit -m "feat: exam creation, public exam taking, and auto-grading"
```

---

## Task 8: Dashboard API

**Files:**
- Create: `backend/src/routes/dashboard.js`
- Modify: `backend/src/app.js` (mount dashboard route)
- Test: `backend/tests/dashboard.test.js`

**Interfaces:**
- Consumes: `requireAuth` from Task 2; `students`, `sessions`, `attendance`, `exams`, `exam_submissions` tables
- Produces: route `GET /api/dashboard` (requireAuth), returning per-student `{ roll_number, name, section, sessions_present, sessions_total, attendance_pct, total_score, total_possible }`

- [ ] **Step 1: Write the failing test**

Create `backend/tests/dashboard.test.js`:
```js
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
```

Run: `cd backend && npm test`
Expected: FAIL (404 on `/api/dashboard`)

- [ ] **Step 2: Implement the dashboard route**

Create `backend/src/routes/dashboard.js`:
```js
const express = require('express');
const { requireAuth } = require('../middleware/auth');

module.exports = function dashboardRoutes(db) {
  const router = express.Router();

  router.get('/dashboard', requireAuth, (req, res) => {
    const { section } = req.query;
    const students = section
      ? db.prepare('SELECT * FROM students WHERE section = ? ORDER BY roll_number').all(section)
      : db.prepare('SELECT * FROM students ORDER BY section, roll_number').all();

    const totalSessionsStmt = db.prepare('SELECT COUNT(*) AS c FROM sessions WHERE section = ?');
    const presentStmt = db.prepare('SELECT COUNT(*) AS c FROM attendance WHERE student_id = ?');
    const examTotalStmt = db.prepare('SELECT COALESCE(SUM(score), 0) AS total_score FROM exam_submissions WHERE student_id = ?');

    const allExams = db.prepare('SELECT questions FROM exams').all();
    const totalPossible = allExams.reduce((sum, e) => {
      const qs = JSON.parse(e.questions);
      return sum + qs.reduce((s, q) => s + q.marks, 0);
    }, 0);

    const result = students.map((s) => {
      const sessionsTotal = totalSessionsStmt.get(s.section).c;
      const sessionsPresent = presentStmt.get(s.id).c;
      const totalScore = examTotalStmt.get(s.id).total_score;
      return {
        roll_number: s.roll_number,
        name: s.name,
        section: s.section,
        sessions_present: sessionsPresent,
        sessions_total: sessionsTotal,
        attendance_pct: sessionsTotal > 0 ? Math.round((sessionsPresent / sessionsTotal) * 100) : 0,
        total_score: totalScore,
        total_possible: totalPossible,
      };
    });
    res.json(result);
  });

  return router;
};
```

- [ ] **Step 3: Mount the dashboard route in app.js**

Modify `backend/src/app.js` — add after the exams routes line:
```js
  app.use('/api', require('./routes/dashboard')(db));
```

- [ ] **Step 4: Run tests and verify they pass**

Run: `cd backend && npm test`
Expected: PASS (full backend suite green)

- [ ] **Step 5: Commit**

```bash
git add backend/src/routes/dashboard.js backend/src/app.js backend/tests/dashboard.test.js
git commit -m "feat: dashboard endpoint aggregating attendance and exam performance"
```

---

## Task 9: Frontend scaffold, API client, and auth flow

**Files:**
- Create: `frontend/package.json`
- Create: `frontend/vite.config.js`
- Create: `frontend/index.html`
- Create: `frontend/src/main.jsx`
- Create: `frontend/src/api.js`
- Create: `frontend/src/App.jsx`
- Create: `frontend/src/components/Nav.jsx`
- Create: `frontend/src/pages/LoginPage.jsx`
- Create: `frontend/src/styles.css`
- Create placeholder files for pages built in later tasks (so `App.jsx` compiles): `frontend/src/pages/AttendancePage.jsx`, `frontend/src/pages/ExamPage.jsx`, `frontend/src/pages/DashboardPage.jsx`, `frontend/src/pages/SessionsPage.jsx`, `frontend/src/pages/StudentsPage.jsx`, `frontend/src/pages/ExamsPage.jsx`

**Interfaces:**
- Consumes: backend API from Tasks 1-8
- Produces: `api` object from `frontend/src/api.js` exposing one method per backend endpoint, used by every later frontend task
- Produces: `<App />` with routing for `/attendance`, `/exam/:token`, `/login`, `/dashboard`, `/sessions`, `/students`, `/exams`, plus `ProtectedRoute` redirect-to-login behavior

This task has no automated tests — per the spec, frontend verification is manual. Each step below ends in a manual check instead of a test run.

- [ ] **Step 1: Create the Vite project and install dependencies**

Create `frontend/package.json`:
```json
{
  "name": "portal-frontend",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-router-dom": "^6.26.0"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^4.3.1",
    "vite": "^5.4.0"
  }
}
```

Create `frontend/vite.config.js`:
```js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
});
```

Create `frontend/index.html`:
```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>CSE 3100 Portal</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
```

Run: `cd frontend && npm install`

- [ ] **Step 2: Create the API client**

Create `frontend/src/api.js`:
```js
const BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(BASE + path, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    method: options.method || 'GET',
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  login: (username, password) => request('/login', { method: 'POST', body: { username, password } }),
  logout: () => request('/logout', { method: 'POST' }),
  me: () => request('/me'),

  attendanceStatus: () => request('/attendance/status'),
  markAttendance: (roll_number) => request('/attendance/mark', { method: 'POST', body: { roll_number } }),

  getExamPublic: (token) => request(`/exams/${token}`),
  submitExam: (token, roll_number, answers) => request(`/exams/${token}/submit`, { method: 'POST', body: { roll_number, answers } }),

  getStudents: (section) => request(`/students${section ? `?section=${encodeURIComponent(section)}` : ''}`),
  addStudent: (student) => request('/students', { method: 'POST', body: student }),
  bulkAddStudents: (students) => request('/students/bulk', { method: 'POST', body: { students } }),

  startSession: (section, max_marks) => request('/sessions', { method: 'POST', body: { section, max_marks } }),
  closeSession: (id) => request(`/sessions/${id}/close`, { method: 'PATCH' }),
  getSessions: () => request('/sessions'),
  getSession: (id) => request(`/sessions/${id}`),

  createExam: (title, questions) => request('/exams', { method: 'POST', body: { title, questions } }),
  getExams: () => request('/exams'),
  getExamSubmissions: (id) => request(`/exams/${id}/submissions`),

  getDashboard: (section) => request(`/dashboard${section ? `?section=${encodeURIComponent(section)}` : ''}`),
};
```

- [ ] **Step 3: Create shared styles**

Create `frontend/src/styles.css`:
```css
body { font-family: system-ui, sans-serif; margin: 0; background: #f7f7f8; color: #1a1a1a; }
.centered-card { max-width: 400px; margin: 10vh auto; padding: 2rem; background: white; border-radius: 8px; box-shadow: 0 1px 4px rgba(0,0,0,0.1); text-align: center; }
.centered-card input, .centered-card button, .centered-card textarea { display: block; width: 100%; margin: 0.5rem 0; padding: 0.5rem; box-sizing: border-box; }
.page { max-width: 900px; margin: 2rem auto; padding: 0 1rem; }
.nav { display: flex; gap: 1rem; padding: 1rem; background: #222; }
.nav a, .nav button { color: white; text-decoration: none; background: none; border: none; cursor: pointer; font: inherit; }
.error { color: #c0392b; }
.success { color: #27ae60; }
table { width: 100%; border-collapse: collapse; margin-top: 1rem; }
th, td { border: 1px solid #ddd; padding: 0.5rem; text-align: left; }
.exam-form { max-width: 700px; margin: 2rem auto; padding: 1rem; }
.question { margin-bottom: 1.5rem; }
```

- [ ] **Step 4: Create the entry point, Nav, and LoginPage**

Create `frontend/src/main.jsx`:
```jsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
```

Create `frontend/src/components/Nav.jsx`:
```jsx
import React from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';

export default function Nav() {
  return (
    <nav className="nav">
      <Link to="/dashboard">Dashboard</Link>
      <Link to="/sessions">Sessions</Link>
      <Link to="/students">Students</Link>
      <Link to="/exams">Exams</Link>
      <button onClick={() => api.logout().then(() => { window.location.href = '/login'; })}>Logout</button>
    </nav>
  );
}
```

Create `frontend/src/pages/LoginPage.jsx`:
```jsx
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';

export default function LoginPage({ onLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      await api.login(username, password);
      onLogin();
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="centered-card">
      <h1>CSE 3100 — Instructor Login</h1>
      <form onSubmit={handleSubmit}>
        <input placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} />
        <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button type="submit">Log in</button>
      </form>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
```

- [ ] **Step 5: Create placeholder pages for later tasks**

Create each of the following with the same minimal placeholder shape (shown for `AttendancePage.jsx`; repeat for `ExamPage.jsx`, `DashboardPage.jsx`, `SessionsPage.jsx`, `StudentsPage.jsx`, `ExamsPage.jsx`, changing only the heading text):

`frontend/src/pages/AttendancePage.jsx`:
```jsx
import React from 'react';

export default function AttendancePage() {
  return <div className="page"><h1>Attendance (coming in Task 10)</h1></div>;
}
```

`frontend/src/pages/ExamPage.jsx`:
```jsx
import React from 'react';

export default function ExamPage() {
  return <div className="page"><h1>Exam (coming in Task 11)</h1></div>;
}
```

`frontend/src/pages/DashboardPage.jsx`:
```jsx
import React from 'react';

export default function DashboardPage() {
  return <div className="page"><h1>Dashboard (coming in Task 15)</h1></div>;
}
```

`frontend/src/pages/SessionsPage.jsx`:
```jsx
import React from 'react';

export default function SessionsPage() {
  return <div className="page"><h1>Sessions (coming in Task 12)</h1></div>;
}
```

`frontend/src/pages/StudentsPage.jsx`:
```jsx
import React from 'react';

export default function StudentsPage() {
  return <div className="page"><h1>Students (coming in Task 13)</h1></div>;
}
```

`frontend/src/pages/ExamsPage.jsx`:
```jsx
import React from 'react';

export default function ExamsPage() {
  return <div className="page"><h1>Exams (coming in Task 14)</h1></div>;
}
```

- [ ] **Step 6: Create App.jsx with routing and the auth gate**

Create `frontend/src/App.jsx`:
```jsx
import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { api } from './api';
import AttendancePage from './pages/AttendancePage';
import ExamPage from './pages/ExamPage';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import SessionsPage from './pages/SessionsPage';
import StudentsPage from './pages/StudentsPage';
import ExamsPage from './pages/ExamsPage';
import Nav from './components/Nav';

function ProtectedRoute({ isAdmin, children }) {
  if (isAdmin === null) return <p>Loading...</p>;
  if (!isAdmin) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  const [isAdmin, setIsAdmin] = useState(null);

  useEffect(() => {
    api.me().then((d) => setIsAdmin(d.isAdmin)).catch(() => setIsAdmin(false));
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/attendance" element={<AttendancePage />} />
        <Route path="/exam/:token" element={<ExamPage />} />
        <Route path="/login" element={<LoginPage onLogin={() => setIsAdmin(true)} />} />
        <Route
          path="/dashboard"
          element={<ProtectedRoute isAdmin={isAdmin}><Nav /><DashboardPage /></ProtectedRoute>}
        />
        <Route
          path="/sessions"
          element={<ProtectedRoute isAdmin={isAdmin}><Nav /><SessionsPage /></ProtectedRoute>}
        />
        <Route
          path="/students"
          element={<ProtectedRoute isAdmin={isAdmin}><Nav /><StudentsPage /></ProtectedRoute>}
        />
        <Route
          path="/exams"
          element={<ProtectedRoute isAdmin={isAdmin}><Nav /><ExamsPage /></ProtectedRoute>}
        />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
```

- [ ] **Step 7: Manually verify the auth flow**

Run in one terminal: `cd backend && npm run start` (after creating a `backend/.env` from `.env.example` with real `ADMIN_USERNAME`/`ADMIN_PASSWORD`)
Run in another terminal: `cd frontend && npm run dev`

Open the printed Vite URL (typically `http://localhost:5173`):
- Navigating to `/dashboard` should redirect to `/login`.
- Logging in with the correct credentials should redirect to `/dashboard` and show the Nav bar.
- Clicking Logout should return you to `/login`.
- Logging in with wrong credentials should show the error message inline.

- [ ] **Step 8: Commit**

```bash
git add frontend
git commit -m "feat: frontend scaffold, API client, routing, and login flow"
```

---

## Task 10: Public Attendance page

**Files:**
- Modify: `frontend/src/pages/AttendancePage.jsx`

**Interfaces:**
- Consumes: `api.attendanceStatus()`, `api.markAttendance(roll_number)` from Task 9

- [ ] **Step 1: Implement the attendance page**

Replace the contents of `frontend/src/pages/AttendancePage.jsx`:
```jsx
import React, { useEffect, useState } from 'react';
import { api } from '../api';

export default function AttendancePage() {
  const [status, setStatus] = useState(null);
  const [roll, setRoll] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const load = () => api.attendanceStatus().then(setStatus).catch(() => {});
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const res = await api.markAttendance(roll);
      setMessage(`Attendance marked for roll ${res.roll_number}`);
    } catch (err) {
      setError(err.message);
    }
  }

  if (!status) return <div className="centered-card"><p>Loading...</p></div>;

  return (
    <div className="centered-card">
      <h1>CSE 3100 — Attendance</h1>
      {status.active ? (
        <>
          <p>Section {status.section} — session is active</p>
          <form onSubmit={handleSubmit}>
            <input placeholder="Roll number" value={roll} onChange={(e) => setRoll(e.target.value)} />
            <button type="submit">Mark Present</button>
          </form>
          {message && <p className="success">{message}</p>}
          {error && <p className="error">{error}</p>}
        </>
      ) : (
        <p>No attendance session is running right now.</p>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Manually verify**

With both dev servers running and a session started via the backend (temporarily insert one directly, or wait until Task 12's Sessions page exists), visit `/attendance`:
- With no active session: shows "No attendance session is running right now."
- Start a session for section A1 (e.g. via `curl -X POST http://localhost:4000/api/sessions ...` after logging in, or revisit after Task 12), enter a seeded roll number, submit, see the success message.
- Submitting the same roll number twice shows the success message both times (idempotent), not an error.
- Submitting an unknown roll number shows the inline error.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/AttendancePage.jsx
git commit -m "feat: public attendance page"
```

---

## Task 11: Public Exam page

**Files:**
- Modify: `frontend/src/pages/ExamPage.jsx`

**Interfaces:**
- Consumes: `api.getExamPublic(token)`, `api.submitExam(token, roll_number, answers)` from Task 9

- [ ] **Step 1: Implement the exam page**

Replace the contents of `frontend/src/pages/ExamPage.jsx`:
```jsx
import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api';

export default function ExamPage() {
  const { token } = useParams();
  const [exam, setExam] = useState(null);
  const [roll, setRoll] = useState('');
  const [started, setStarted] = useState(false);
  const [answers, setAnswers] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getExamPublic(token).then(setExam).catch((err) => setError(err.message));
  }, [token]);

  function start(e) {
    e.preventDefault();
    if (!roll) return;
    setAnswers(new Array(exam.questions.length).fill(null));
    setStarted(true);
  }

  async function submit() {
    setError('');
    try {
      const res = await api.submitExam(token, roll, answers);
      setResult(res);
    } catch (err) {
      setError(err.message);
    }
  }

  if (error && !exam) return <div className="centered-card"><p className="error">{error}</p></div>;
  if (!exam) return <div className="centered-card"><p>Loading...</p></div>;
  if (result) {
    return (
      <div className="centered-card">
        <h1>{exam.title}</h1>
        <p>Your score: {result.score} / {result.max_score}</p>
      </div>
    );
  }

  if (!started) {
    return (
      <div className="centered-card">
        <h1>{exam.title}</h1>
        <form onSubmit={start}>
          <input placeholder="Roll number" value={roll} onChange={(e) => setRoll(e.target.value)} />
          <button type="submit">Start</button>
        </form>
      </div>
    );
  }

  return (
    <div className="exam-form">
      <h1>{exam.title}</h1>
      {exam.questions.map((q, qi) => (
        <div key={qi} className="question">
          <p>{qi + 1}. {q.question} ({q.marks} marks)</p>
          {q.options.map((opt, oi) => (
            <label key={oi} style={{ display: 'block' }}>
              <input
                type="radio"
                name={`q${qi}`}
                checked={answers[qi] === oi}
                onChange={() => setAnswers((a) => a.map((v, i) => (i === qi ? oi : v)))}
              />
              {opt}
            </label>
          ))}
        </div>
      ))}
      <button onClick={submit}>Submit Exam</button>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
```

- [ ] **Step 2: Manually verify**

Create an exam via the backend (temporarily via `curl` with a logged-in session, or wait until Task 14's Exams page exists), then visit `/exam/<token>`:
- Enter a seeded roll number, start, answer questions, submit, see the score immediately.
- Submitting again with the same roll number shows "You've already submitted this exam."
- An unknown token shows an inline error instead of a blank/crashed page.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/ExamPage.jsx
git commit -m "feat: public exam-taking page with immediate scoring"
```

---

## Task 12: Admin Sessions page

**Files:**
- Modify: `frontend/src/pages/SessionsPage.jsx`

**Interfaces:**
- Consumes: `api.getSessions()`, `api.startSession(section, max_marks)`, `api.closeSession(id)` from Task 9

- [ ] **Step 1: Implement the sessions page**

Replace the contents of `frontend/src/pages/SessionsPage.jsx`:
```jsx
import React, { useEffect, useState } from 'react';
import { api } from '../api';

const SECTIONS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export default function SessionsPage() {
  const [sessions, setSessions] = useState([]);
  const [section, setSection] = useState(SECTIONS[0]);
  const [maxMarks, setMaxMarks] = useState(10);
  const [active, setActive] = useState(null);
  const [error, setError] = useState('');

  function load() {
    api.getSessions().then((list) => {
      setSessions(list);
      setActive(list.find((s) => s.status === 'active') || null);
    });
  }

  useEffect(() => {
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, []);

  async function start(e) {
    e.preventDefault();
    setError('');
    try {
      await api.startSession(section, Number(maxMarks));
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function close(id) {
    await api.closeSession(id);
    load();
  }

  return (
    <div className="page">
      <h1>Sessions</h1>
      {!active && (
        <form onSubmit={start}>
          <select value={section} onChange={(e) => setSection(e.target.value)}>
            {SECTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <input type="number" value={maxMarks} onChange={(e) => setMaxMarks(e.target.value)} />
          <button type="submit">Start</button>
        </form>
      )}
      {error && <p className="error">{error}</p>}
      {active && (
        <div className="active-session">
          <p>Active session: {active.section} ({active.max_marks} marks) — {active.present_count}/{active.total_students} present</p>
          <button onClick={() => close(active.id)}>Close Session</button>
        </div>
      )}
      <h2>History</h2>
      <ul>
        {sessions.map((s) => (
          <li key={s.id}>
            {s.section} · {s.started_at} · {s.max_marks} marks · {s.present_count}/{s.total_students} present · {s.status}
          </li>
        ))}
      </ul>
    </div>
  );
}
```

- [ ] **Step 2: Manually verify**

Visit `/sessions` while logged in:
- Starting a session for a section shows the active-session panel with a live-updating present count (confirm by marking attendance from `/attendance` in another tab and watching the count update within 5s).
- The start form is hidden while a session is active; closing it brings the form back.
- History lists past sessions with correct counts.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/SessionsPage.jsx
git commit -m "feat: admin sessions page for starting/closing attendance sessions"
```

---

## Task 13: Admin Students page

**Files:**
- Modify: `frontend/src/pages/StudentsPage.jsx`

**Interfaces:**
- Consumes: `api.getStudents(section)`, `api.addStudent(student)`, `api.bulkAddStudents(students)` from Task 9

- [ ] **Step 1: Implement the students page**

Replace the contents of `frontend/src/pages/StudentsPage.jsx`:
```jsx
import React, { useEffect, useState } from 'react';
import { api } from '../api';

const SECTIONS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export default function StudentsPage() {
  const [section, setSection] = useState(SECTIONS[0]);
  const [students, setStudents] = useState([]);
  const [rollNumber, setRollNumber] = useState('');
  const [name, setName] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [error, setError] = useState('');

  function load() {
    api.getStudents(section).then(setStudents);
  }

  useEffect(load, [section]);

  async function addOne(e) {
    e.preventDefault();
    setError('');
    try {
      await api.addStudent({ roll_number: rollNumber, name, section });
      setRollNumber('');
      setName('');
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function addBulk(e) {
    e.preventDefault();
    setError('');
    try {
      const list = bulkText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((line) => {
          const [roll_number, ...nameParts] = line.split(',').map((p) => p.trim());
          return { roll_number, name: nameParts.join(', '), section };
        });
      await api.bulkAddStudents(list);
      setBulkText('');
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="page">
      <h1>Students</h1>
      <select value={section} onChange={(e) => setSection(e.target.value)}>
        {SECTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
      </select>

      <h2>Add one</h2>
      <form onSubmit={addOne}>
        <input placeholder="Roll number" value={rollNumber} onChange={(e) => setRollNumber(e.target.value)} />
        <input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
        <button type="submit">Add</button>
      </form>

      <h2>Bulk add (one per line: roll,name)</h2>
      <form onSubmit={addBulk}>
        <textarea rows={6} value={bulkText} onChange={(e) => setBulkText(e.target.value)} placeholder={'21,Jane Doe\n22,John Smith'} />
        <button type="submit">Import</button>
      </form>
      {error && <p className="error">{error}</p>}

      <h2>Roster ({section})</h2>
      <ul>
        {students.map((s) => <li key={s.id}>{s.roll_number} — {s.name}</li>)}
      </ul>
    </div>
  );
}
```

- [ ] **Step 2: Manually verify**

Visit `/students` while logged in:
- Adding a single student appears in the roster list below.
- Adding a duplicate roll number shows the inline error from the backend.
- Bulk-pasting a few `roll,name` lines imports them all; re-importing the same list shows 0 inserted (no crash, no duplicate rows).
- Switching the section dropdown reloads the roster for that section.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/StudentsPage.jsx
git commit -m "feat: admin students roster page with single and bulk add"
```

---

## Task 14: Admin Exams page

**Files:**
- Modify: `frontend/src/pages/ExamsPage.jsx`

**Interfaces:**
- Consumes: `api.getExams()`, `api.createExam(title, questions)`, `api.getExamSubmissions(id)` from Task 9

- [ ] **Step 1: Implement the exams page**

Replace the contents of `frontend/src/pages/ExamsPage.jsx`:
```jsx
import React, { useEffect, useState } from 'react';
import { api } from '../api';

export default function ExamsPage() {
  const [exams, setExams] = useState([]);
  const [title, setTitle] = useState('');
  const [json, setJson] = useState('');
  const [error, setError] = useState('');
  const [submissions, setSubmissions] = useState(null);

  function load() {
    api.getExams().then(setExams);
  }
  useEffect(load, []);

  async function create(e) {
    e.preventDefault();
    setError('');
    try {
      const questions = JSON.parse(json);
      await api.createExam(title, questions);
      setTitle('');
      setJson('');
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function viewSubmissions(id) {
    const rows = await api.getExamSubmissions(id);
    setSubmissions({ id, rows });
  }

  return (
    <div className="page">
      <h1>Exams</h1>
      <form onSubmit={create}>
        <input placeholder="Exam title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <textarea
          rows={10}
          placeholder='[{"question":"...","options":["A","B"],"answer":0,"marks":2}]'
          value={json}
          onChange={(e) => setJson(e.target.value)}
        />
        <button type="submit">Create Exam</button>
      </form>
      {error && <p className="error">{error}</p>}

      <h2>Existing exams</h2>
      <ul>
        {exams.map((e) => (
          <li key={e.id}>
            {e.title} — {e.submission_count} submissions — link: <code>/exam/{e.share_token}</code>{' '}
            <button onClick={() => viewSubmissions(e.id)}>View submissions</button>
          </li>
        ))}
      </ul>

      {submissions && (
        <div>
          <h3>Submissions</h3>
          <ul>
            {submissions.rows.map((r, i) => <li key={i}>{r.roll_number} — {r.name}: {r.score}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Manually verify**

Visit `/exams` while logged in:
- Pasting valid MCQ JSON with a title creates the exam and shows it in the list with a `/exam/<token>` link.
- Pasting invalid JSON (malformed syntax or a question missing a field) shows the inline error instead of crashing.
- Opening the shown `/exam/<token>` link in a new tab loads the public ExamPage from Task 11.
- After a student submits (Task 11), clicking "View submissions" lists their roll number, name, and score.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/ExamsPage.jsx
git commit -m "feat: admin exams page for creating exams and viewing submissions"
```

---

## Task 15: Admin Dashboard page

**Files:**
- Modify: `frontend/src/pages/DashboardPage.jsx`

**Interfaces:**
- Consumes: `api.getDashboard(section)` from Task 9

- [ ] **Step 1: Implement the dashboard page**

Replace the contents of `frontend/src/pages/DashboardPage.jsx`:
```jsx
import React, { useEffect, useState } from 'react';
import { api } from '../api';

const SECTIONS = ['', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export default function DashboardPage() {
  const [section, setSection] = useState('');
  const [rows, setRows] = useState([]);

  useEffect(() => {
    api.getDashboard(section || undefined).then(setRows);
  }, [section]);

  return (
    <div className="page">
      <h1>Dashboard</h1>
      <select value={section} onChange={(e) => setSection(e.target.value)}>
        {SECTIONS.map((s) => <option key={s} value={s}>{s || 'All sections'}</option>)}
      </select>
      <table>
        <thead>
          <tr><th>Roll</th><th>Name</th><th>Section</th><th>Attendance</th><th>Exam Score</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.roll_number}>
              <td>{r.roll_number}</td>
              <td>{r.name}</td>
              <td>{r.section}</td>
              <td>{r.sessions_total === 0 ? '—' : `${r.attendance_pct}% (${r.sessions_present}/${r.sessions_total})`}</td>
              <td>{r.total_score} / {r.total_possible}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
```

- [ ] **Step 2: Manually verify**

Visit `/dashboard` while logged in, with at least one seeded student, one closed session with attendance, and one exam submission in the database:
- The table shows one row per student with the correct attendance percentage and exam totals.
- Filtering by section via the dropdown narrows the table to that section only.
- A student with no sessions yet shows `—` instead of a percentage, not `NaN%`.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/DashboardPage.jsx
git commit -m "feat: admin dashboard with per-student attendance and exam totals"
```

---

## Task 16: Deployment artifacts and demo seed data

**Files:**
- Create: `backend/scripts/seed-demo.js`
- Create: `ecosystem.config.js`
- Create: `nginx.conf.example`
- Create: `README.md`

**Interfaces:**
- Consumes: `createDb` from Task 1

- [ ] **Step 1: Create a demo seed script**

Create `backend/scripts/seed-demo.js`:
```js
const path = require('path');
const { createDb } = require('../src/db');

const dbPath = path.join(__dirname, '..', 'data.sqlite');
const db = createDb(dbPath);

const demoStudents = [
  { roll_number: '1', name: 'Alice Rahman', section: 'A1' },
  { roll_number: '2', name: 'Bilal Hasan', section: 'A1' },
  { roll_number: '3', name: 'Chandni Akter', section: 'A1' },
];

const insert = db.prepare('INSERT OR IGNORE INTO students (roll_number, name, section) VALUES (?, ?, ?)');
for (const s of demoStudents) insert.run(s.roll_number, s.name, s.section);

console.log(`Seeded ${demoStudents.length} demo students into ${dbPath}`);
db.close();
```

Run: `cd backend && npm run seed:demo`
Expected: prints "Seeded 3 demo students..." and `backend/data.sqlite` now contains them (verify with `node -e "const {createDb}=require('./src/db'); const db=createDb('./data.sqlite'); console.log(db.prepare('SELECT * FROM students').all())"` from `backend/`)

- [ ] **Step 2: Create the PM2 ecosystem file**

Create `ecosystem.config.js` (repo root):
```js
module.exports = {
  apps: [
    {
      name: 'portal-api',
      cwd: './backend',
      script: 'src/server.js',
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};
```

- [ ] **Step 3: Create the Nginx example config**

Create `nginx.conf.example` (repo root):
```
server {
    listen 80;
    server_name your-domain.example.com;

    root /path/to/StudentManagementPortal/frontend/dist;
    index index.html;

    location /api/ {
        proxy_pass http://127.0.0.1:4000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location / {
        try_files $uri /index.html;
    }
}
```

- [ ] **Step 4: Write the README**

Create `README.md` (repo root):
```markdown
# CSE 3100 Student Management Portal

Attendance tracking and auto-graded MCQ exams for lab sections, with a single
instructor login and no student accounts.

## Local development

Backend:
```
cd backend
cp .env.example .env   # edit ADMIN_USERNAME/ADMIN_PASSWORD/SESSION_SECRET
npm install
npm run seed:demo      # optional: adds 3 demo students to A1
npm run start
```

Frontend (separate terminal):
```
cd frontend
npm install
npm run dev
```

Visit the Vite URL for the student-facing pages (`/attendance`, `/exam/:token`)
and the instructor pages (`/login`, `/dashboard`, `/sessions`, `/students`, `/exams`).

## Running tests

```
cd backend
npm test
```

## Production deployment (VPS)

1. Copy the repo to the VPS, create `backend/.env` with real credentials.
2. `cd backend && npm install --production`
3. `cd frontend && npm install && npm run build` (outputs `frontend/dist`)
4. From the repo root: `pm2 start ecosystem.config.js`
5. Copy `nginx.conf.example` to your Nginx sites-available, update `server_name`
   and the `root` path, then reload Nginx.
6. Point DNS at the VPS and set up SSL (e.g. via certbot) as usual.
```

- [ ] **Step 5: Commit**

```bash
git add backend/scripts/seed-demo.js ecosystem.config.js nginx.conf.example README.md
git commit -m "chore: add demo seed script, PM2/Nginx deployment config, and README"
```
