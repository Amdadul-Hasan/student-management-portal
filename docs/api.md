# API Reference

All routes are served under `/api` (see `backend/src/app.ts`).

## Conventions

### Response envelope
All JSON endpoints use `createReply` (`shared/src/util/createReply.ts`):

- **Success (`2xx`):** `{ "success": true, "data": <payload>, "error": null }`
- **Failure (`4xx` / `5xx`):** `{ "success": false, "data": null, "error": "<message>" }`

Binary Excel exports (`.xlsx`) and OAuth redirects (`302`) bypass the JSON envelope on success and return the JSON envelope on errors.

### Authentication & roles
Authentication uses an `express-session` cookie backed by SQLite (`HttpOnly`, `SameSite=Lax`, `Secure` in production, 7-day max age).

- **Public:** No session required.
- **Signed-in:** Requires any authenticated role (`admin` or `student`) via `requireSignedIn`. Returns `401` (`Not authenticated`) otherwise.
- **Admin:** Requires `role === 'admin'` via `requireAdmin`. Returns `401` (`Not authenticated`) otherwise.
- **Student:** Requires `role === 'student'` and a linked student record via `requireStudent`. Returns `401` (`Not authenticated`), `403` (`Students only`), or `403` (`Link your roll number first`).

### Common errors
- Malformed JSON body: `400` `Invalid request`
- Unmatched `/api/*` path: `404` `Not found`
- Unhandled server error: `500` `Internal server error`
- Rate limit exceeded: `429` `Too many requests, please try again shortly`

### Sections & IDs
- Valid sections: `A1`, `A2`, `B1`, `B2`, `C1`, `C2`.
- Most `:id` route parameters pass through `toId()`: non-integer strings map to `0` and return `404`.
- DB timestamps use UTC `YYYY-MM-DD HH:MM:SS` (`sessions`, `attendance`, `created_at`, `submitted_at`) or ISO 8601 UTC strings (`exams.starts_at`/`ends_at`, `assignments.due_at`).

---

## Health

### GET /api/health
- **Auth:** Public
- **Response (`200`):** `{ "ok": true }`
- **Errors:** Common errors only.

---

## Auth

### POST /api/login
- **Auth:** Public (rate limit: 10 req/min per IP)
- **Body:** `{ "username": string, "password": string }` (required)
- **Response (`200`):** `{ "ok": true }` (regenerates session, sets `role: 'admin'`)
- **Errors:**
  - `401` `Invalid credentials`
  - `429` `Too many requests, please try again shortly`
  - `500` `Session regeneration failed` | `Session save failed`

### GET /api/auth/google
- **Auth:** Public (rate limit: 60 req/min per IP)
- **Response (`302`):** Redirects to Google OAuth consent screen (`scope=openid email profile`) with a session-bound `state`.
- **Errors:**
  - `429` `Too many requests, please try again shortly`
  - `500` `Session save failed`
  - `503` `Google sign-in is not configured`

### GET /api/auth/google/callback
- **Auth:** Public (rate limit: 60 req/min per IP)
- **Query:** `state` (string), `code` (string), or `error` (string)
- **Response (`302`):** On success, regenerates session (`role: 'student'`, `user_id`) and redirects to `/`. On OAuth failure, redirects to `/login?error=<reason>` (`invalid_state`, `google_denied`, `email_not_verified`, `google_failed`).
- **Errors:**
  - `429` `Too many requests, please try again shortly`
  - `503` `Google sign-in is not configured`

### POST /api/logout
- **Auth:** Public
- **Response (`200`):** `{ "ok": true }` (destroys current session)
- **Errors:** `500` `Logout failed`

### GET /api/me
- **Auth:** Public
- **Response (`200`):**
  - Anonymous or admin: `{ "role": "admin" | null, "user_id": number | null }`
  - Student: `{ "role": "student", "user_id": number, "student_id"?: number, "student": { "roll_number": string, "name": string, "section": Section } | null }`
- **Errors:** Common errors only.

---

## Test Only

### POST /api/test/login-as-student
- **Auth:** Public — **mounted only when `NODE_ENV=test`**
- **Body:** `{ "roll_number"?: string | number }` (unknown fields rejected)
- **Response (`200`):** `{ "ok": true }` (creates or reuses test user, sets `role: 'student'` session)
- **Errors:**
  - `400` Validation error
  - `404` `Student not found`
  - `500` `Session regeneration failed` | `Session save failed`

---

## Semesters

### GET /api/semesters
- **Auth:** Admin
- **Response (`200`):** Array of `Semester`: `{ id, term, year, is_active, is_archived, created_at }` ordered by `year DESC, term ASC`.
- **Errors:** `401` `Not authenticated`

### POST /api/semesters
- **Auth:** Admin
- **Body:** `{ "term": "Fall" | "Spring", "year": integer (2000..2100) }` (both required)
- **Response (`201`):** Created `Semester` object.
- **Errors:**
  - `400` Validation error
  - `401` `Not authenticated`
  - `409` `<term> <year> already exists`

### PATCH /api/semesters/:id/activate
- **Auth:** Admin
- **Response (`200`):** `{ "ok": true }` (marks semester active and deactivates others)
- **Errors:**
  - `401` `Not authenticated`
  - `404` `Semester not found`
  - `409` `Archived semesters cannot be activated`

### PATCH /api/semesters/:id/archive
- **Auth:** Admin
- **Response (`200`):** `{ "ok": true }` (archives an inactive semester)
- **Errors:**
  - `401` `Not authenticated`
  - `404` `Semester not found`
  - `409` `Activate another semester first`

---

## Students

### GET /api/students
- **Auth:** Admin
- **Query:** `section` (optional `Section`), `semester_id` (optional positive integer; defaults to active semester)
- **Response (`200`):** Array of `Student`: `{ id, roll_number, name, email, section }`, only students enrolled in the resolved semester.
- **Errors:**
  - `400` Validation error (`semester_id must be a positive integer`)
  - `401` `Not authenticated`
  - `404` `No active semester`

### POST /api/students
- **Auth:** Admin
- **Body:** `{ "roll_number": string | number, "name": string, "section": Section, "email"?: string | null, "semester_id"?: number }` (`email` allows `""`/`null`; otherwise must match basic email pattern; `semester_id` defaults to the active semester). Creates the student and enrolls them in that semester's section together.
- **Response (`201`):** Created `Student`.
- **Errors:**
  - `400` Validation error (`roll_number is required`, `section is required`, `Section <name> does not exist for this semester`, `email is not valid`, `Semester <id> not found`, etc.)
  - `401` `Not authenticated`
  - `404` `No active semester`
  - `409` `Roll number <roll> already exists`

### POST /api/students/bulk
- **Auth:** Admin
- **Body:** `{ "students": Array<{ roll_number, name, section, email? }>, "semester_id"?: number }` (non-empty array; same item rules as `POST /api/students`). All-or-nothing validation; duplicate roll numbers are skipped with `INSERT OR IGNORE`. Each newly inserted (not skipped) student is also enrolled in the resolved semester's section.
- **Response (`201`):** `{ "inserted": number, "skipped": number }`
- **Errors:**
  - `400` Validation error (`students must be a non-empty array`, `Section <name> does not exist for this semester`, or row validation message)
  - `401` `Not authenticated`
  - `404` `No active semester`

### PUT /api/students/:id
- **Auth:** Admin
- **Body:** `{ "roll_number": string | number, "name": string, "email"?: string | null, "section"?: Section, "semester_id"?: number }` (`section`/enrollment kept unchanged if `section` is omitted; `semester_id` defaults to the active semester). If `section` is given, creates or updates this student's enrollment for that semester.
- **Response (`200`):** Updated `Student` (its `section` reflects the student's real enrollment for the resolved semester).
- **Errors:**
  - `400` Validation error (`Section <name> does not exist for this semester`, `Semester <id> not found`, etc.)
  - `401` `Not authenticated`
  - `404` `Student not found` / `No active semester`
  - `409` `Roll number <roll> already exists`

### DELETE /api/students/:id
- **Auth:** Admin
- **Query:** `semester_id` (optional positive integer; defaults to the active semester)
- **Response (`200`):** `{ "deleted": true }`. Only removes the student's enrollment for that semester — the student record, their attendance, and their exam submissions are kept, since they may be enrolled in other semesters.
- **Errors:**
  - `401` `Not authenticated`
  - `404` `Student not found in this semester` / `No active semester`

### POST /api/enrollments
- **Auth:** Admin
- **Body:** `{ "roll_number": string, "section": Section, "semester_id"?: number }` (`semester_id` defaults to the active semester). Enrolls an existing student (identified by roll number) who isn't yet enrolled in that semester.
- **Response (`201`):** `Student` (reflecting the new enrollment's section).
- **Errors:**
  - `400` Validation error (`roll_number is required`, `section is required`, `Section <name> does not exist for this semester`, `Semester <id> not found`)
  - `401` `Not authenticated`
  - `404` `Student with roll number <roll> not found` / `No active semester`
  - `409` `Student is already enrolled in this semester`

---

## Sessions

### GET /api/sessions
- **Auth:** Admin
- **Response (`200`):** Array of `SessionListItem`: `{ id, section, name, max_marks, status, started_at, closed_at, expires_at, present_count, total_students }` ordered by `started_at DESC, id DESC`. Lazily closes expired sessions first.
- **Errors:** `401` `Not authenticated`

### POST /api/sessions
- **Auth:** Admin
- **Body:** `{ "section": Section, "max_marks": number (> 0), "name"?: string (max 100, allows ""), "expires_at"?: ISO 8601 date-time (> now) }`
- **Response (`201`):** `{ id, section, name, max_marks, status: "active", expires_at }`
- **Errors:**
  - `400` Validation error
  - `401` `Not authenticated`
  - `409` `A session is already active. Close it before starting a new one.`

### GET /api/sessions/:id
- **Auth:** Admin
- **Response (`200`):** `SessionDetail`: session fields plus `present: string[]` and `absent: string[]` (roll numbers). Lazily closes expired sessions first.
- **Errors:**
  - `401` `Not authenticated`
  - `404` `Session not found`

### PATCH /api/sessions/:id/close
- **Auth:** Admin
- **Response (`200`):** `{ "ok": true }`
- **Errors:**
  - `401` `Not authenticated`
  - `404` `No active session with that id`

### GET /api/sessions/:id/export
- **Auth:** Admin
- **Response (`200`):** Excel workbook (`application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`), filename `attendance-<section>-<YYYY-MM-DD>.xlsx`. Columns: `roll`, `marks` (with late penalty), `submittedAt`. Sorted numerically by roll number.
- **Errors:**
  - `401` `Not authenticated`
  - `404` `Session not found`

---

## Attendance

### GET /api/attendance/status
- **Auth:** Public
- **Response (`200`):**
  - Inactive: `{ "active": false }`
  - Active: `{ "active": true, "section": Section, "max_marks": number, "started_at": string, "expires_at": string | null, "present_count": number, "total_students": number }`
- **Errors:** Common errors only.

### POST /api/attendance/mark
- **Auth:** Student (rate limit: 200 req/min per IP)
- **Body:** None required (uses the signed-in student's linked account).
- **Response (`200`):** `{ "ok": true, "roll_number": string }` (idempotent insert via `INSERT OR IGNORE`)
- **Errors:**
  - `401` `Not authenticated`
  - `403` `Students only` | `Link your roll number first` | `Student account is not linked`
  - `404` `Student not found`
  - `409` `No attendance session is currently active` | `You are not in the section currently running`
  - `429` `Too many requests, please try again shortly`

### GET /api/me/attendance
- **Auth:** Student
- **Response (`200`):** `{ "percentage": number, "held": number, "attended": number, "sessions": Array<{ session_id, name, started_at, status: "present" | "absent" }> }` (closed sessions for the student's section, newest first)
- **Errors:**
  - `401` `Not authenticated`
  - `403` `Students only` | `Link your roll number first` | `Student account is not linked`
  - `404` `Student not found`

---

## Exams

Question validation (`convert: false`, strict types):
- `type`: `"single"` (default) or `"multiple"`
- `question`: non-empty string (must contain `\S`)
- `options`: array of at least 2 strings (may be empty strings)
- `answer` (`type: "single"` only): integer index `0..options.length - 1`
- `answers` (`type: "multiple"` only): non-empty unique array of integer indexes `0..options.length - 1`
- `marks`: positive number (`> 0`)

### GET /api/exams
- **Auth:** Admin
- **Query:** `semester_id` (optional positive integer; defaults to active semester)
- **Response (`200`):** Array of `ExamListItem`: `{ id, title, starts_at, ends_at, share_token, created_at, semester_id, submission_count }` ordered by `created_at DESC`.
- **Errors:**
  - `400` Validation error
  - `401` `Not authenticated`

### POST /api/exams
- **Auth:** Admin
- **Body:** `{ "title": string, "questions": Question[], "starts_at": ISO 8601 date-time, "ends_at": ISO 8601 date-time, "story"?: string | null }` (`ends_at` must be after `starts_at`; blank `story` stored as `null`)
- **Response (`201`):** `{ "id": number, "title": string, "share_token": string }`
- **Errors:**
  - `400` Validation error or `ends_at must be after starts_at`
  - `401` `Not authenticated`
  - `409` `No active semester`

### GET /api/exams/:id/detail
- **Auth:** Admin
- **Response (`200`):** Full `Exam` including parsed `questions` with answer keys.
- **Errors:**
  - `401` `Not authenticated`
  - `404` `Exam not found`

### PUT /api/exams/:id
- **Auth:** Admin
- **Body:** `{ "title": string, "questions": Question[], "starts_at": ISO 8601 date-time | null, "ends_at": ISO 8601 date-time | null, "story"?: string | null }` (legacy `null` `starts_at`/`ends_at` may be preserved only after the exam has started). After `starts_at`, times, question count, option count, and extra question fields are locked; editing answers or marks regrades existing submissions in a transaction.
- **Response (`200`):** `{ "id": number, "title": string, "share_token": string, "regraded": number }`
- **Errors:**
  - `400` Validation error, `starts_at and ends_at must be ISO 8601 date-times`, or `ends_at must be after starts_at`
  - `401` `Not authenticated`
  - `404` `Exam not found`
  - `409` Locked structural change after start, or `Exam changed while editing; reload and try again`

### GET /api/exams/:id/submissions
- **Auth:** Admin
- **Response (`200`):** Array of `{ roll_number, name, score, submitted_at }` ordered by `roll_number`.
- **Errors:**
  - `401` `Not authenticated`
  - `404` `Exam not found`

### GET /api/exams/:id/export
- **Auth:** Admin
- **Response (`200`):** Excel workbook (`application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`), filename `exam-<id>-submissions.xlsx`. Columns: `roll`, `marks`, `total`, `submittedAt`. Sorted numerically by roll number.
- **Errors:**
  - `401` `Not authenticated`
  - `404` `Exam not found`

### GET /api/exams/:id/analysis
- **Auth:** Admin
- **Response (`200`):** `{ "submission_count": number, "questions": Array<{ index, question, marks, answered, correct, percent_correct, option_counts, correct_options }> }` (`percent_correct` is `null` with 0 submissions).
- **Errors:**
  - `401` `Not authenticated`
  - `404` `Exam not found`

### GET /api/exams/:token
- **Auth:** Public
- **Response (`200`):** `{ title, questions: PublicQuestion[], starts_at, ends_at, story }`. Answer keys are never returned. Before `starts_at`, `questions` is `[]` and `story` is `null`.
- **Errors:** `404` `Exam not found`

### POST /api/exams/:token/start
- **Auth:** Public (rate limits: 200 req/min per IP, 5 req/min per roll number or IP)
- **Body:** `{ "roll_number": string | number (non-zero) }`
- **Response (`200`):** `{ "remaining_seconds": number | null }` (`null` for legacy exams with no `ends_at`)
- **Errors:**
  - `400` `roll_number is required`
  - `403` `This exam has not started yet` | `This exam has ended`
  - `404` `Exam not found` | `Roll number not found`
  - `409` `You've already submitted this exam`
  - `429` `Too many requests, please try again shortly`

### POST /api/exams/:token/submit
- **Auth:** Public (rate limits: 200 req/min per IP, 5 req/min per roll number or IP). Allows a 60-second grace period after `ends_at`.
- **Body:** `{ "roll_number": string | number (non-zero), "answers"?: Array<number | number[] | null> | null }`
- **Response (`200`):** `{ "score": number, "max_score": number }`
- **Errors:**
  - `400` Validation error
  - `403` `This exam has not started yet` | `Time is up for this exam`
  - `404` `Exam not found` | `Roll number not found`
  - `409` `You've already submitted this exam`
  - `429` `Too many requests, please try again shortly`

---

## Assignments

### GET /api/assignments
- **Auth:** Admin
- **Query:** `semester_id` (optional positive integer; defaults to active semester)
- **Response (`200`):** Array of `Assignment`: `{ id, semester_id, title, description, due_at, max_marks, is_team, submission_type, late_penalty_percent_per_day, hard_cutoff_at, created_at }` ordered by `due_at ASC, id ASC`.
- **Errors:**
  - `400` Validation error
  - `401` `Not authenticated`
  - `404` `No active semester`

### POST /api/assignments
- **Auth:** Admin
- **Body:** `{ "semester_id"?: positive integer, "title": non-empty string, "description"?: string, "due_at": ISO 8601 date-time, "max_marks": positive integer, "is_team": boolean, "submission_type": "link" | "file" }` (`convert: false`)
- **Response (`201`):** Created `Assignment`.
- **Errors:**
  - `400` Validation error or `Semester <id> not found`
  - `401` `Not authenticated`
  - `404` `No active semester`

### PUT /api/assignments/:id
- **Auth:** Admin
- **Body:** `{ "title": non-empty string, "description"?: string, "due_at": ISO 8601 date-time, "max_marks": positive integer, "is_team": boolean, "submission_type": "link" | "file" }` (`convert: false`; `description` kept unchanged if omitted)
- **Response (`200`):** Updated `Assignment`.
- **Errors:**
  - `400` Validation error
  - `401` `Not authenticated`
  - `404` `Assignment not found`

### DELETE /api/assignments/:id
- **Auth:** Admin
- **Response (`200`):** `{ "deleted": true }`
- **Errors:**
  - `401` `Not authenticated`
  - `404` `Assignment not found`

### POST /api/assignments/:id/submission
- **Auth:** Student
- **Body:** `{ "url": string (https URL, max 2048 chars) }`
- **Response:** `201` with created `AssignmentSubmission`, or `200` with updated `AssignmentSubmission` when resubmitting an unlocked, on-time submission.
- **Errors:**
  - `400` `This is a team assignment` (also returned when `submission_type === 'file'`), `url is required`, or `url must be a valid https URL`
  - `401` `Not authenticated`
  - `403` `Students only` | `Link your roll number first` | `Submissions are closed for this assignment`
  - `404` `Assignment not found` (also if not in active semester)
  - `409` `This submission is locked` (already graded or previously submitted late)

### GET /api/me/assignments
- **Auth:** Student
- **Response (`200`):** Array of `StudentAssignment` (assignments in active semester ordered by `due_at ASC`, each with `submission: AssignmentSubmission | null`). Returns `[]` if no active semester.
- **Errors:**
  - `401` `Not authenticated`
  - `403` `Students only` | `Link your roll number first`

### GET /api/me/assignments/:id
- **Auth:** Student
- **Response (`200`):** Single `StudentAssignment` (with `submission: AssignmentSubmission | null`).
- **Errors:**
  - `401` `Not authenticated`
  - `403` `Students only` | `Link your roll number first`
  - `404` `Assignment not found`

---

## Course Content

### GET /api/labs
- **Auth:** Signed-in
- **Query:** `semester_id` (optional positive integer; defaults to active semester)
- **Response (`200`):** Array of `LabWithMaterials`: `{ id, semester_id, phase, number, title, topics, week, materials: Material[] }` ordered by `number ASC` (materials ordered by `position ASC, id ASC`). Returns `[]` if no active semester or no labs exist.
- **Errors:**
  - `400` Validation error (`semester_id must be a positive integer`)
  - `401` `Not authenticated`

### PUT /api/labs/:id
- **Auth:** Admin
- **Body:** `{ "title": non-empty trimmed string, "week": integer (1..52) | null, "topics": string (allows "") }` (all required)
- **Response (`200`):** Updated `Lab`: `{ id, semester_id, phase, number, title, topics, week }`.
- **Errors:**
  - `400` Validation error
  - `401` `Not authenticated`
  - `404` `Lab not found`

### GET /api/materials
- **Auth:** Signed-in
- **Response (`200`):** Array of general resource-library `Material` objects (`lab_id: null`): `{ id, lab_id, category, title, url, position }` ordered by `position ASC, id ASC`.
- **Errors:** `401` `Not authenticated`

### POST /api/materials
- **Auth:** Admin
- **Body:** `{ "lab_id": positive integer | null, "category": non-empty trimmed string, "title": non-empty trimmed string, "url": string (https URL with hostname, max 2048 chars) }` (all required; assigned `position` = last position in its group + 1)
- **Response (`201`):** Created `Material`.
- **Errors:**
  - `400` Validation error (`url must start with https://`, etc.) or `Lab does not exist`
  - `401` `Not authenticated`

### PUT /api/materials/order
- **Auth:** Admin
- **Body:** `{ "lab_id": positive integer | null, "material_ids": positive integer[] }` (`material_ids` must match the exact set of material IDs in that group; rewrites positions `0, 1, 2, ...` in a transaction)
- **Response (`200`):** Reordered array of `Material` for that group (`position ASC, id ASC`).
- **Errors:**
  - `400` Validation error or `material_ids must match the materials in this group`
  - `401` `Not authenticated`

### PUT /api/materials/:id
- **Auth:** Admin
- **Body:** `{ "category": non-empty trimmed string, "title": non-empty trimmed string, "url": string (https URL with hostname, max 2048 chars) }` (all required)
- **Response (`200`):** Updated `Material`.
- **Errors:**
  - `400` Validation error (`url must start with https://`, etc.)
  - `401` `Not authenticated`
  - `404` `Material not found`

### DELETE /api/materials/:id
- **Auth:** Admin
- **Response (`200`):** `{ "deleted": true }`
- **Errors:**
  - `401` `Not authenticated`
  - `404` `Material not found`

---

## Dashboard

### GET /api/dashboard
- **Auth:** Admin
- **Query:** `section` (optional string; unknown section matches no students, empty returns all)
- **Response (`200`):**
  ```json
  {
    "rows": [
      {
        "roll_number": "20210104001",
        "name": "Jane Doe",
        "section": "A1",
        "sessions_present": 3,
        "sessions_total": 4,
        "attendance_pct": 75,
        "total_score": 18,
        "total_possible": 20
      }
    ],
    "low_attendance": [
      {
        "student_id": 1,
        "roll_number": "20210104002",
        "name": "John Smith",
        "section": "A1",
        "percentage": 50
      }
    ]
  }
  ```
  (`low_attendance` includes students with at least one closed session whose attendance is below `LOW_ATTENDANCE_THRESHOLD`.)
- **Errors:**
  - `400` Validation error
  - `401` `Not authenticated`
