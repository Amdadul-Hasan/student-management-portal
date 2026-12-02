# Student Management Portal — Design Spec

Date: 2026-12-02
Status: Approved for implementation

## 1. Purpose

A personal tool for the instructor of CSE 3100 (Software Engineering Lab) to:

- Take attendance during lab sessions via a public, no-login student page.
- Run auto-graded MCQ exams via a shareable public link, no student login.
- See an at-a-glance dashboard of attendance and exam performance per student.

Single instructor, single running cohort at a time (no multi-semester history in this MVP — see Non-goals).

## 2. Architecture

- **Frontend**: React (Vite), single-page app with client-side routing. Built to static assets.
- **Backend**: Node.js + Express REST API.
- **Database**: SQLite via `better-sqlite3`, single file on disk.
- **Deployment**: One VPS. Express API runs under PM2. Nginx serves the built frontend static files and reverse-proxies `/api/*` to the Express process. This mirrors the Nginx/PM2 pattern already taught in the course (Lab 5).
- **Auth**: Single hardcoded instructor account via `.env` (`ADMIN_USERNAME`, `ADMIN_PASSWORD`). No student accounts — students only ever enter a roll number, never a password.

### Repo layout
```
/backend   — Express API, SQLite DB file, migrations/seed scripts
/frontend  — React app (admin pages + public pages)
/docs      — specs and plans
```

## 3. Data model (SQLite)

```sql
students (
  id INTEGER PRIMARY KEY,
  roll_number TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  section TEXT NOT NULL CHECK (section IN ('A1','A2','B1','B2','C1','C2'))
)

sessions (
  id INTEGER PRIMARY KEY,
  section TEXT NOT NULL CHECK (section IN ('A1','A2','B1','B2','C1','C2')),
  max_marks INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active','closed')) DEFAULT 'active',
  started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  closed_at DATETIME
)
-- Invariant: at most one row with status = 'active' at any time (enforced in application logic).

attendance (
  id INTEGER PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  student_id INTEGER NOT NULL REFERENCES students(id),
  marked_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (session_id, student_id)
)

exams (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  questions TEXT NOT NULL,       -- JSON array, see section 4
  share_token TEXT NOT NULL UNIQUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
)

exam_submissions (
  id INTEGER PRIMARY KEY,
  exam_id INTEGER NOT NULL REFERENCES exams(id),
  student_id INTEGER NOT NULL REFERENCES students(id),
  answers TEXT NOT NULL,         -- JSON array of chosen option indices, same length/order as questions
  score REAL NOT NULL,
  submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (exam_id, student_id)
)
```

## 4. MCQ JSON format

The instructor pastes a JSON array when creating an exam:

```json
[
  {
    "question": "What does HTTP stand for?",
    "options": ["Hyper Text Transfer Protocol", "High Transfer Text Protocol", "Host Transfer Protocol", "None"],
    "answer": 0,
    "marks": 2
  }
]
```

- `answer` is the zero-based index into `options` of the correct choice.
- `marks` is the points awarded for a fully correct answer to that question (no partial credit).
- Validated on exam creation: every question needs `question` (non-empty string), `options` (array of 2+ strings), `answer` (integer within range), `marks` (positive number). Reject the whole paste with a clear error listing which question index failed, rather than partially importing.

## 5. API

### Public (no auth)
- `GET /api/attendance/status` → `{ active: false }` or `{ active: true, section, max_marks, started_at }`
- `POST /api/attendance/mark` `{ roll_number }` → validates an active session exists and the roll number belongs to a student in that session's section; inserts into `attendance` (idempotent — re-submitting just returns the existing "already marked" success state, not an error)
- `GET /api/exams/:token` → exam title + questions **without** the `answer` field
- `POST /api/exams/:token/submit` `{ roll_number, answers }` → validates roll number exists, rejects a second submission from the same student, grades against the stored answer key, stores the submission, returns `{ score, max_score }` immediately

### Admin (session-cookie protected)
- `POST /api/login` `{ username, password }` → sets httpOnly session cookie
- `POST /api/logout`
- `GET /api/students?section=A1` / `POST /api/students` (single) / `POST /api/students/bulk` (paste a list to seed a section's roster)
- `POST /api/sessions` `{ section, max_marks }` → rejects if another session is already `active`
- `PATCH /api/sessions/:id/close`
- `GET /api/sessions` → history + per-session attendance counts
- `GET /api/sessions/:id` → present/absent roll number lists for that session
- `POST /api/exams` `{ title, questions }` → validates per section 4, generates `share_token` (random URL-safe string)
- `GET /api/exams` → list with submission counts
- `GET /api/exams/:id/submissions`
- `GET /api/dashboard` → per student: `{ roll_number, name, section, sessions_present, sessions_total, attendance_pct, total_score, total_possible }`

## 6. Frontend routes

Public:
- `/attendance` — roll number entry, shows active session status or empty state
- `/exam/:token` — roll number entry, then MCQ form, then immediate score

Admin (redirect to `/login` if not authenticated):
- `/login`
- `/dashboard` — per-student attendance % and exam totals, filterable by section
- `/sessions` — start/close a session, live present/absent view, history
- `/students` — manage roster per section
- `/exams` — create exam (paste JSON), list exams with share links, view submissions

## 7. Error handling

- Invalid roll number on attendance/exam → inline message, not a thrown error: "Roll number not found in this section."
- Wrong-section roll number during an active session for a different section → "This roll number isn't in the section currently running."
- Duplicate exam submission → "You've already submitted this exam," no re-grading.
- No active session on `/attendance` → friendly empty state.
- Starting a session while one is already active → admin UI blocks it with "Close the active session first."
- Light per-IP rate limiting on the two public POST endpoints to absorb refresh-mashing, not abuse-grade protection.

## 8. Testing

- Backend unit tests: MCQ grading (correct scoring incl. edge cases like empty answers array), attendance marking (section match, duplicate idempotency, no-active-session case), exam JSON validation.
- Manual verification: both public flows end-to-end against seed data, and dashboard numbers cross-checked against known seed attendance/exam records.
- No e2e browser automation in this MVP.

## 9. Non-goals (explicitly out of scope for this MVP)

- Multi-semester/historical tracking — this version only tracks whichever students/sessions/exams currently exist in the database. Re-seeding for a new semester is a manual/future concern.
- Session PIN/code beyond roll number — attendance trust model is "you're in the room."
- Real-time push updates (websockets) — admin views poll on a timer instead.
- Partial credit, multi-select MCQ answers, or question types beyond single-choice MCQ.
- Password reset / multi-admin accounts — one hardcoded instructor login only.
