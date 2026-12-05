# GitHub issues: CSE 3100 Student Management Portal

This file lists the issues for the next semester. Each section below is a parent issue (an epic). Each `###` entry under it is a sub-issue that one student owns. The features come from [feature-gaps.md](feature-gaps.md).

Total: 90 sub-issues across 9 epics, 197 points.

## How the issues are cut

- Each issue is a complete slice of a feature. If the feature needs changes in `backend`, `shared`, and `frontend`, all of those changes are in the same issue and the same PR.
- Merging any issue leaves the app working. No page breaks, no buttons that do nothing, no settings that have no effect.
- When an issue changes how something works for users (for example, attendance now needs sign-in), everything that change touches is updated in the same PR, including the end-to-end tests.
- Some issues only add a database table. That is safe to merge on its own because nothing uses it yet.
- "Blocked by" lists the issues that must be merged before you can open your PR for review. See "Suggested order" at the end of this file.

## How to work on an issue

1. Pick an open sub-issue that has no assignee. Assign yourself before you write any code. One assignee per issue.
2. Check "Blocked by". If a blocking issue is not merged yet, you can still read the code, plan, and talk to the person who owns the blocker. Build on top of their branch only if you both agree.
3. Create a branch from `master` named `<issue-number>-short-title`, for example `42-low-attendance-alerts`.
4. Open a pull request early as a draft. Put `Closes #<issue-number>` in the PR description so the issue closes on merge.
5. Before you ask for review, rebase on the latest `master` and make sure every item in the definition of done is true.
6. Respond to review comments in the PR. Do not open a new PR for the same issue.

If an issue is unclear, ask in the issue comments, not in private chat, so everyone working nearby can see the answer. Lines marked "Open question for instructor" must be answered in the issue before you start that part.

## Sizes and points

| Size | Points | Meaning |
| ---- | ------ | ------- |
| S | 1 | A small change, about a day of work |
| M | 2 | One endpoint with its page, or one table with its tests, a few days of work |
| L | 3 | A full feature across backend, shared, and frontend, about a week of work |

## Definition of done (applies to every issue)

- `npm run typecheck`, `npm test`, and `npm run test:e2e` pass locally.
- After your PR is merged, the app works end to end. If you change an API request or response, every caller in the frontend and every test is updated in the same PR.
- New backend behaviour has tests in `tests/backend/`. New shared utilities have tests in `tests/shared/`.
- UI changes include a screenshot or short recording in the PR description.
- The PR description says what changed, how you tested it, and anything the reviewer should look at closely.
- No real student names, roll numbers, or emails anywhere in code, tests, or seed data. Use fake data only.
- No secrets in the repo. New config goes in `backend/.env.example` as a placeholder.
- No new npm dependency unless the issue says so or the instructor approves it in the issue comments.

## Database migration rules

Many of you will add TypeORM migrations at the same time. To avoid broken ordering:

- Create migrations with `npm run migrate:create -- src/migrations/<Name>` from the repo root. One migration per PR.
- Never edit a migration that is already merged into `master`. Add a new one instead.
- Rebase on `master` right before merge. If another migration was merged with a later timestamp than yours, recreate yours so it runs last.
- Every migration needs a working `down()` method. Test it with `npm run migrate:revert`.
- A migration must work on a database that already has data, not only on an empty one.

## Current state of the code (read this before you start)

- Backend: Express 5 with TypeORM on SQLite, in `backend/src`. Each route lives in its own file under `backend/src/routes/<area>/` and is registered in `backend/src/app.ts`. Entities are in `backend/src/schemas/`.
- Frontend: React 18 with Vite and React Router, in `frontend/src`. Pages are in `frontend/src/pages/`, API calls in `frontend/src/api.ts`.
- Shared types and utilities used by both sides are in `shared/src`.
- Auth today: one instructor login from env variables. `backend/src/middleware/auth.ts` sets `req.user = { is_admin }` from the session. `requireAdmin` protects instructor routes. Students have no accounts.
- Students today type their roll number into the attendance page and the exam page. Anyone who knows a roll number can mark attendance or submit an exam for that student.
- Sections are a fixed list in `shared/src/util/sections.ts` (`A1`, `A2`, `B1`, `B2`, `C1`, `C2`). Keep these names.
- Exams are single-answer MCQs. See `shared/src/types/exam.ts` and `shared/src/util/grading.ts`.

---

## EPIC: Student accounts and roles

Students sign in with Google, link their account to their roll number once, and then see only their own data. Attendance and exams stop trusting a roll number typed into a form.

### AUTH-01: Replace the admin flag with roles

- Parent: Student accounts and roles
- Labels: `backend`, `shared`, `frontend`, `auth`, `foundation`
- Size: M (2 points)
- Blocked by: none

Context: `backend/src/middleware/auth.ts` sets `req.user = { is_admin: boolean }`. We need a second role for students.

Tasks:
- Change `req.user` to `{ role: 'admin' | 'student' | null, user_id: number | null }`. Update `backend/src/types/express.d.ts`.
- Keep `requireAdmin` working with the new shape. Update the instructor login in `backend/src/routes/auth/login.ts` to set `role: 'admin'` in the session.
- Update `GET /api/me` and its type in `shared/src/types/auth.ts` to return the role.
- Update every place in the frontend that reads `is_admin`.

Acceptance criteria:
- [ ] No code reads `is_admin` any more.
- [ ] Instructor login and all instructor pages work as before.
- [ ] `tests/backend/middleware.test.ts` covers all three role values.

### AUTH-02: Google OAuth setup guide and config

- Parent: Student accounts and roles
- Labels: `docs`, `config`, `auth`
- Size: S (1 point)
- Blocked by: none

Context: Google sign-in needs a client ID and client secret from Google Cloud Console. Every developer needs their own for local testing.

Tasks:
- Write `docs/google-oauth-setup.md`: how to create an OAuth client, which redirect URI to use locally, and which values to copy.
- Add `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, and `ALLOWED_EMAIL_DOMAINS` to `backend/.env.example` with placeholder values.
- Read these in `backend/src/env.ts`. They are optional for now so the app still starts without them. AUTH-04 makes them required in production.

Acceptance criteria:
- [ ] A classmate can follow the guide and get a working client without asking you anything.
- [ ] No real IDs or secrets are committed.

### AUTH-03: Users table

- Parent: Student accounts and roles
- Labels: `backend`, `shared`, `database`, `foundation`
- Size: M (2 points)
- Blocked by: none

Context: There is no table for people who sign in. Students are rows in `students`, created by the instructor, with no login.

Tasks:
- Add a `UserEntity` in `backend/src/schemas/users.ts` with: `id`, `google_sub` (unique), `email` (unique), `name`, `role`, `student_id` (nullable, unique, foreign key to `students`), `created_at`.
- Add the migration. Export the entity from `backend/src/schemas/index.ts`.
- Add the shared type in `shared/src/types/`.

Acceptance criteria:
- [ ] Migration runs and reverts cleanly.
- [ ] A test shows two users cannot link to the same student.

### AUTH-04: Sign in with Google

- Parent: Student accounts and roles
- Labels: `backend`, `frontend`, `auth`
- Size: L (3 points)
- Blocked by: AUTH-01, AUTH-02, AUTH-03

Context: Students will sign in with Google using the standard OAuth 2.0 authorization code flow. `frontend/src/pages/LoginPage.tsx` only has the instructor form today.

Tasks:
- Backend: add `GET /api/auth/google`. It creates a random `state` value, stores it in the session, and redirects to Google.
- Backend: add `GET /api/auth/google/callback`. It checks `state`, exchanges the code for tokens using Node's built-in `fetch`, reads the ID token claims, and requires `email_verified` to be true. Find or create the user by `google_sub`, set `role: 'student'` and `user_id` in the session, regenerate the session ID, and redirect to the frontend.
- Backend: in production, refuse to start if the Google env variables are missing.
- Frontend: add a "Sign in with Google" button to the login page. Keep the instructor form. Show a readable message for each error code the callback can return.
- Do not add an OAuth library unless the instructor approves it in the issue.

Acceptance criteria:
- [ ] A wrong or missing `state` is rejected.
- [ ] Tests cover the callback with Google's token endpoint mocked.
- [ ] Screenshot of the login page and one error state.

### AUTH-05: Restrict sign-in to allowed email domains

- Parent: Student accounts and roles
- Labels: `backend`, `frontend`, `auth`, `security`
- Size: S (1 point)
- Blocked by: AUTH-04

Context: Only university accounts should be able to sign in.

Tasks:
- In the callback, compare the email domain with `ALLOWED_EMAIL_DOMAINS` (comma separated). Compare in lower case and match the full domain, so `evil-aust.edu` does not pass for `aust.edu`.
- On rejection, do not create a user. Redirect to the login page with an error code, and show a message for that code on the login page.

Acceptance criteria:
- [ ] Tests cover an allowed domain, a blocked domain, a look-alike domain, and mixed case.

### AUTH-06: Link account to roll number

- Parent: Student accounts and roles
- Labels: `backend`, `frontend`, `auth`
- Size: L (3 points)
- Blocked by: AUTH-04

Context: After first sign-in, a student must say which roll number is theirs. The roll number must already exist in `students` (the instructor creates those).

Tasks:
- Backend: add `POST /api/me/roll-number` with body `{ roll_number }`, for signed-in students who are not linked yet. Reject if the roll number does not exist or is already linked to another user. Use the same error for both so the endpoint cannot be used to check which roll numbers exist.
- Backend: rate limit this endpoint with `express-rate-limit` (already installed). Once linked, students cannot change it themselves.
- Backend: include the linked roll number, name, and section in `GET /api/me`.
- Frontend: add an onboarding page where the student enters their roll number once, with a clear warning that only the instructor can change it later.
- Frontend: after sign-in, a student with no linked roll number is sent to this page. A linked student who opens it is sent away.

Acceptance criteria:
- [ ] Tests cover: success, unknown roll number, already linked to someone else, already linked to self, not signed in.
- [ ] Loading, error, and success states on the page.

### AUTH-07: requireStudent middleware

- Parent: Student accounts and roles
- Labels: `backend`, `auth`
- Size: S (1 point)
- Blocked by: AUTH-06

Context: Instructor routes use `requireAdmin`. Student-only routes need the same kind of guard.

Tasks:
- Add `requireStudent` in `backend/src/middleware/auth.ts`. It allows a request only when the role is `student` and the account is linked to a student record. It sets `req.user.student_id` for the route to use.
- Return 401 when not signed in, and 403 when signed in but not linked yet, with an error message the frontend can use.

Acceptance criteria:
- [ ] Unit tests cover: no session, admin session, student without roll number, student with roll number.

### AUTH-08: Instructor can unlink a student account

- Parent: Student accounts and roles
- Labels: `backend`, `frontend`, `auth`
- Size: M (2 points)
- Blocked by: AUTH-06

Context: Students will sometimes enter the wrong roll number. Only the instructor should fix it.

Tasks:
- Backend: add `DELETE /api/students/:id/account-link` (admin only). It clears `student_id` on the linked user.
- Frontend: on `frontend/src/pages/StudentsPage.tsx`, show which students have a linked account and the linked email, with an "Unlink" button and an in-page confirmation.

Acceptance criteria:
- [ ] Tests cover admin and non-admin calls.
- [ ] Screenshot in the PR.

### AUTH-09: Sign out for students

- Parent: Student accounts and roles
- Labels: `backend`, `frontend`, `auth`
- Size: S (1 point)
- Blocked by: AUTH-04

Context: `backend/src/routes/auth/logout.ts` exists for the instructor.

Tasks:
- Make sure logout destroys the session for both roles and clears the cookie.
- Add a "Sign out" action that students can reach.

Acceptance criteria:
- [ ] Test that `/api/me` returns no role after logout.

### AUTH-10: Role-based route guards and student home

- Parent: Student accounts and roles
- Labels: `frontend`, `auth`
- Size: M (2 points)
- Blocked by: AUTH-06, AUTH-09

Context: `frontend/src/App.tsx` decides which pages need a login and only knows about the instructor. `frontend/src/components/Nav.tsx` only has instructor links.

Tasks:
- Add a small guard component that takes the allowed roles and redirects others to the right place (login, onboarding, or their home page). Apply it to every route in `App.tsx`.
- Show a student nav with Home and Sign out. Later issues add their own links.
- Add a student home page with name, roll number, and section from `/api/me`.

Acceptance criteria:
- [ ] A student cannot open instructor pages, and an instructor is not sent to student onboarding.
- [ ] Screenshots of the nav for both roles.

### AUTH-11: Test-only sign-in for end-to-end tests

- Parent: Student accounts and roles
- Labels: `backend`, `testing`, `security`
- Size: M (2 points)
- Blocked by: AUTH-06

Context: Playwright tests in `tests/e2e/` cannot sign in with real Google accounts. They need a way to start a linked student session.

Tasks:
- Add `POST /api/test/login-as-student` with `{ roll_number }`. It creates a fake user linked to that student and starts a student session.
- Register it only when `NODE_ENV === 'test'`. In any other environment the path must return 404.
- Add a helper in `tests/e2e/helpers.ts` that uses it.

Acceptance criteria:
- [ ] A backend test asserts the route returns 404 when `NODE_ENV` is `production` and when it is `development`.
- [ ] The PR description explains why this cannot leak into production.

### AUTH-12: Attendance marking requires sign-in

- Parent: Student accounts and roles
- Labels: `backend`, `shared`, `frontend`, `security`, `attendance`
- Size: L (3 points)
- Blocked by: AUTH-07, AUTH-10, AUTH-11

Context: `backend/src/routes/attendance/mark.ts` takes `roll_number` from the request body, so anyone can mark attendance for anyone. `frontend/src/pages/AttendancePage.tsx` asks for a roll number.

Tasks:
- Backend: protect the route with `requireStudent` and take the student from the session. Keep the existing checks (session open, section match, no double marking).
- Shared: remove `roll_number` from the attendance input type.
- Frontend: remove the roll number input. Show the student's name and a "Mark present" button. If not signed in, send the student to sign in and back to this page afterwards.
- Tests: update `tests/backend/routes/attendance.test.ts` and `tests/e2e/sessions-attendance.spec.ts` to the new flow.

Acceptance criteria:
- [ ] An anonymous request gets 401.
- [ ] A student cannot mark attendance for another student by any means.
- [ ] All existing tests pass after the update.

### AUTH-13: Exams require sign-in

- Parent: Student accounts and roles
- Labels: `backend`, `shared`, `frontend`, `security`, `exams`
- Size: L (3 points)
- Blocked by: AUTH-07, AUTH-10, AUTH-11

Context: `backend/src/routes/exams/start.ts` and `submit.ts` take `roll_number` from the body. The types are `StartExamInput` and `SubmitExamInput` in `shared/src/types/exam.ts`. `frontend/src/pages/ExamPage.tsx` asks for a roll number.

Tasks:
- Backend: protect start and submit with `requireStudent` and take the student from the session. Keep the existing rate limiter and timer logic.
- Shared: remove `roll_number` from both input types.
- Frontend: remove the roll number step, show the student's name before they start, and redirect to sign in and back to the exam link when needed.
- Tests: update backend exam tests and `tests/e2e/exams.spec.ts`.

Acceptance criteria:
- [ ] A student cannot start or submit for someone else.
- [ ] All existing tests pass after the update.

### AUTH-14: My attendance

- Parent: Student accounts and roles
- Labels: `backend`, `shared`, `frontend`, `attendance`
- Size: M (2 points)
- Blocked by: AUTH-07, AUTH-10, ATT-01

Tasks:
- Backend: add `GET /api/me/attendance`. Return every closed session for the student's section with present or absent, plus the overall percentage from the ATT-01 helper.
- Frontend: add a "My attendance" page and nav link. Show date, session name, and status, with the percentage at the top. Highlight the percentage when below 70%.

Acceptance criteria:
- [ ] A student can only see their own records. Test this.
- [ ] Empty state when there are no sessions yet.

### AUTH-15: My exam results

- Parent: Student accounts and roles
- Labels: `backend`, `shared`, `frontend`, `exams`
- Size: M (2 points)
- Blocked by: AUTH-07, AUTH-10

Tasks:
- Backend: add `GET /api/me/exams`. Return each exam the student submitted with score, max score, and submission time. Do not return answer keys.
- Frontend: add a "My exams" page and nav link.

Acceptance criteria:
- [ ] Test that no `answer` field appears anywhere in the response.
- [ ] Empty, loading, and error states.

### AUTH-16: My checkpoint marks

- Parent: Student accounts and roles
- Labels: `backend`, `shared`, `frontend`, `checkpoints`
- Size: M (2 points)
- Blocked by: AUTH-07, AUTH-10, CP-07

Tasks:
- Backend: add `GET /api/me/marks`. Return each checkpoint with per-item marks, total, max, and the instructor's comment.
- Frontend: add a "My marks" page and nav link. One card per checkpoint with the rubric breakdown, total, and comment. Checkpoints with no marks show "Not graded yet".

Acceptance criteria:
- [ ] A student can only see their own marks. Test this.
- [ ] Screenshot in the PR.

### AUTH-17: End-to-end test for the student flow

- Parent: Student accounts and roles
- Labels: `testing`
- Size: M (2 points)
- Blocked by: AUTH-12, AUTH-14

Tasks:
- Add `tests/e2e/student.spec.ts`: a student signs in through the test-only route, marks attendance, and sees it on My attendance.
- Add a second case: a student who is signed in but not linked is sent to onboarding.

Acceptance criteria:
- [ ] Passes with `npm run test:e2e`.

---

## EPIC: Semesters, sections, and enrollment

Data from different semesters is kept apart. Sections become editable records. A student is enrolled in one section for one semester.

### TERM-01: Semesters table

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `shared`, `database`, `foundation`
- Size: M (2 points)
- Blocked by: none

Tasks:
- Add `SemesterEntity`: `id`, `term` (`Fall` or `Spring`), `year`, `is_active`, `is_archived`, `created_at`. Unique on `term` and `year`. Add the shared type.
- Only one semester can be active at a time. Enforce this in code and test it.
- The migration creates one semester for the current term and year, marked active, so existing data has a home.

Acceptance criteria:
- [ ] Migration runs and reverts cleanly on a database that already has data.

### TERM-02: Manage semesters

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `frontend`
- Size: L (3 points)
- Blocked by: TERM-01

Tasks:
- Backend: admin routes to list, create, set active, and archive semesters. Follow the one-file-per-route pattern and validate bodies with `joi`.
- Frontend: new instructor page to list, create, activate, and archive semesters. Archiving asks for confirmation using an in-page dialog. Add a nav link.

Acceptance criteria:
- [ ] Tests for each route, including setting a second semester active.
- [ ] Screenshot in the PR.

### TERM-03: Sections table

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `shared`, `database`, `foundation`
- Size: M (2 points)
- Blocked by: TERM-01

Context: Sections are hardcoded in `shared/src/util/sections.ts` and stored as an enum on students and sessions.

Tasks:
- Add `SectionEntity`: `id`, `semester_id`, `name`. Unique on `semester_id` and `name`. Add the shared type.
- The migration creates `A1`, `A2`, `B1`, `B2`, `C1`, `C2` for the semester from TERM-01.
- Do not change any existing code that uses `SECTIONS`. Later issues move off it.

Acceptance criteria:
- [ ] Migration runs and reverts cleanly.

### TERM-04: Enrollments table

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `shared`, `database`, `foundation`
- Size: L (3 points)
- Blocked by: TERM-03

Context: `students.section` stores the section directly, so a student cannot have history across semesters.

Tasks:
- Add `EnrollmentEntity`: `id`, `student_id`, `semester_id`, `section_id`. Unique on `student_id` and `semester_id`.
- The migration copies every existing `students.section` into an enrollment for the first semester.
- Keep `students.section` for now so nothing breaks. TERM-05 stops reading it.

Acceptance criteria:
- [ ] Migration test: given students in each section, after migration each has exactly one matching enrollment.
- [ ] `down()` restores the original state.

### TERM-05: Students are managed through enrollments

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `shared`, `frontend`
- Size: L (3 points)
- Blocked by: TERM-04

Tasks:
- Backend: update `backend/src/routes/students/*.ts` so list, create, update, and remove work through enrollments for a `semester_id` (default: the active semester). Removing a student from a semester removes the enrollment, not the student record. New students still get `students.section` filled so older code keeps working until TERM-11.
- Shared: update the student types to include the enrollment's section.
- Frontend: update `StudentsPage.tsx` to the new response shape. Add an action to enroll an existing student in the current semester.
- Update every other frontend caller of the students API.

Acceptance criteria:
- [ ] Existing student tests updated and passing. New tests for semester filtering.
- [ ] Students page works exactly as before for the active semester.

### TERM-06: Sessions belong to a semester and section

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `shared`, `frontend`, `database`, `attendance`
- Size: L (3 points)
- Blocked by: TERM-04

Tasks:
- Backend: add `semester_id` and `section_id` to sessions with a migration that fills them for existing rows. Session list and create routes use them and filter by semester (default active).
- Backend: attendance marking checks the student's enrollment section, not `students.section`.
- Frontend: update `SessionsPage.tsx` and every other caller to the new request and response shape.

Acceptance criteria:
- [ ] Existing session and attendance tests updated and passing.
- [ ] Creating a session and marking attendance works end to end.

### TERM-07: Exams belong to a semester

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `database`, `exams`
- Size: S (1 point)
- Blocked by: TERM-01

Tasks:
- Add `semester_id` to exams with a migration that fills existing rows. New exams get the active semester.
- `GET /api/exams` filters by `semester_id` (default active). The frontend needs no change.

Acceptance criteria:
- [ ] Tests for the filter.

### TERM-08: Dashboard scoped to a semester

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `dashboard`
- Size: S (1 point)
- Blocked by: TERM-05, TERM-06

Tasks:
- `backend/src/routes/dashboard/get.ts` accepts `semester_id` (default active) and counts only that semester's data. The frontend needs no change.

Acceptance criteria:
- [ ] Test with two semesters of data shows no mixing.

### TERM-09: Semester switcher

- Parent: Semesters, sections, and enrollment
- Labels: `frontend`
- Size: M (2 points)
- Blocked by: TERM-02, TERM-05, TERM-06, TERM-07, TERM-08

Tasks:
- Add a semester dropdown to `Nav.tsx` for instructors. Store the choice in `localStorage`.
- Pass the selected `semester_id` from `frontend/src/api.ts` on every call that supports it.

Acceptance criteria:
- [ ] Changing the semester reloads data on the current page.
- [ ] Students, sessions, exams, and dashboard all follow the switcher.

### TERM-10: Manage sections

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `frontend`
- Size: M (2 points)
- Blocked by: TERM-02, TERM-05, TERM-06

Tasks:
- Backend: admin routes to list, add, and rename sections for a semester. Deleting a section with enrolled students or sessions is rejected with a clear message.
- Frontend: manage sections on the semesters page.
- Frontend: replace every hardcoded section list in dropdowns (see `frontend/src/components/Select.tsx` usages) with data from the API.

Acceptance criteria:
- [ ] No frontend file imports `SECTIONS`.
- [ ] A newly added section can be used to create a student and a session.

### TERM-11: Remove the legacy section columns

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `shared`, `database`
- Size: M (2 points)
- Blocked by: TERM-10, TERM-12

Tasks:
- Migration drops `students.section` and the old section column on sessions.
- Remove `SECTIONS` and the `Section` type from `shared/src/util/sections.ts` and fix everything that used them, including `tests/shared/sections.test.ts` and the seed script.

Acceptance criteria:
- [ ] `grep -r SECTIONS backend frontend shared` finds nothing.
- [ ] Migration reverts cleanly and restores the columns from enrollments.

### TERM-12: Bulk import into a semester

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `shared`, `frontend`
- Size: M (2 points)
- Blocked by: TERM-05

Context: `backend/src/routes/students/bulk-create.ts` already imports many students.

Tasks:
- Backend: accept `semester_id`. Existing roll numbers get a new enrollment instead of a duplicate student. Return a per-row report: created, enrolled, or rejected with the reason.
- Frontend: show the per-row report after import.

Acceptance criteria:
- [ ] Tests for a mixed file with new, existing, and invalid rows.

### TERM-13: Archived semesters are read-only

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `frontend`
- Size: L (3 points)
- Blocked by: TERM-09

Tasks:
- Backend: add a helper that rejects writes (create, update, delete, mark attendance, submit exam) on data that belongs to an archived semester. Return 409 with a clear message.
- Frontend: when the selected semester is archived, show a banner and disable edit buttons on all instructor pages.

Acceptance criteria:
- [ ] Tests for at least one write route in each area.
- [ ] Screenshot of the banner.

### TERM-14: Courses

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `shared`, `frontend`, `database`
- Size: L (3 points)
- Blocked by: TERM-09

Context: The portal should support more than one course on the same server.

Tasks:
- Backend: add `CourseEntity`: `id`, `code` (for example `CSE 3100`), `title`. Add `course_id` to semesters. The migration creates `CSE 3100` and links existing semesters to it. Admin routes to list and create courses.
- Frontend: if there is more than one course, show a course dropdown next to the semester dropdown. The semester list depends on the chosen course. Hidden when there is only one course.

Acceptance criteria:
- [ ] Migration runs and reverts cleanly.
- [ ] Screenshot with two courses.

### TERM-15: Instructor accounts in the database

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `frontend`, `auth`, `database`
- Size: L (3 points)
- Blocked by: AUTH-04, TERM-14

Context: Today there is one instructor whose username and password come from env variables.

Tasks:
- Backend: allow users with an email in a new `instructors` table to sign in with Google and get `role: 'admin'`.
- Backend: keep the env-based login working as a bootstrap account for first setup.
- Frontend: instructor page to add and remove instructor emails.

Open question for instructor: should the env-based login be removed once the first instructor exists?

Acceptance criteria:
- [ ] Tests for an allowed instructor, a non-listed email, and the bootstrap login.

### TERM-16: Instructors only see their own courses

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `frontend`, `auth`, `security`
- Size: L (3 points)
- Blocked by: TERM-15

Tasks:
- Backend: add a `course_instructors` link table. Every admin route checks that the requested data belongs to a course the instructor is assigned to.
- Frontend: assign instructors to courses on the instructors page. The course dropdown only lists the signed-in instructor's courses.

Acceptance criteria:
- [ ] Tests show instructor A cannot read or change instructor B's course data through any route group.

---

## EPIC: Attendance improvements

The instructor can correct attendance, and the dashboard warns about students below 70%.

### ATT-01: Attendance percentage helper

- Parent: Attendance improvements
- Labels: `shared`, `attendance`
- Size: S (1 point)
- Blocked by: none

Tasks:
- Add a function in `shared/src/util/` that takes sessions held and sessions attended and returns a percentage. Decide and document what happens with zero sessions.
- Add `LOW_ATTENDANCE_THRESHOLD = 70` next to it.

Acceptance criteria:
- [ ] Unit tests in `tests/shared/` including zero sessions and rounding.

### ATT-02: Instructor can override attendance

- Parent: Attendance improvements
- Labels: `backend`, `shared`, `frontend`, `database`, `attendance`
- Size: L (3 points)
- Blocked by: TERM-06

Context: `backend/src/schemas/attendance.ts` only stores `marked_at`. `frontend/src/pages/SessionsPage.tsx` shows who attended but cannot change it.

Tasks:
- Backend: add `source` (`self` or `instructor`) and `updated_at` to attendance with a migration. Existing rows become `self`.
- Backend: add `PUT /api/sessions/:id/attendance/:studentId` (admin only) with `{ present: boolean }`. Works on open and closed sessions. Present creates the row with `source: 'instructor'`. Absent deletes it.
- Frontend: in the session detail, list every enrolled student with a present or absent toggle. Mark rows changed by the instructor.

Acceptance criteria:
- [ ] Tests for both directions, a past session, and a student not in that section (rejected).
- [ ] Screenshot in the PR.

### ATT-03: Per-student attendance history

- Parent: Attendance improvements
- Labels: `backend`, `frontend`, `attendance`
- Size: M (2 points)
- Blocked by: ATT-01

Tasks:
- Backend: add `GET /api/students/:id/attendance` (admin only).
- Frontend: on the students page, clicking a student shows their session-by-session attendance and percentage.

Acceptance criteria:
- [ ] Backend tests and a screenshot.

### ATT-04: Low-attendance alerts on the dashboard

- Parent: Attendance improvements
- Labels: `backend`, `shared`, `frontend`, `dashboard`, `attendance`
- Size: M (2 points)
- Blocked by: ATT-01

Context: `backend/src/routes/dashboard/get.ts` builds the dashboard data. See `shared/src/types/dashboard.ts`.

Tasks:
- Backend: add `low_attendance: { student_id, roll_number, name, section, percentage }[]` for students below the threshold, sorted lowest first. Count only closed sessions so a session in progress does not push everyone below 70%.
- Frontend: add a card to `DashboardPage.tsx` listing these students, filterable by section.

Acceptance criteria:
- [ ] Tests for a student at exactly 70% (not included) and one at 69% (included).
- [ ] Empty state says no students are below 70%.

### ATT-05: End-to-end test for attendance override

- Parent: Attendance improvements
- Labels: `testing`
- Size: S (1 point)
- Blocked by: ATT-02, ATT-04

Tasks:
- Extend `tests/e2e/sessions-attendance.spec.ts`: the instructor marks a student present in a closed session, and the dashboard low-attendance card updates.

Acceptance criteria:
- [ ] Passes with `npm run test:e2e`.

---

## EPIC: Exams and assessments

Instructors can fix exams after publishing, use more question types, shuffle questions, and find bad questions.

### EXAM-01: Edit an exam

- Parent: Exams and assessments
- Labels: `backend`, `frontend`, `exams`
- Size: L (3 points)
- Blocked by: none

Context: Exams can be created (`backend/src/routes/exams/create.ts`) but not edited.

Tasks:
- Backend: add `PUT /api/exams/:id` (admin only) with the same body as create.
- Before the exam starts, anything can change.
- After it starts, only text can change: title, story, question text, and option text. Answers, marks, and the number of questions are locked so existing scores stay correct. EXAM-02 unlocks answers and marks.
- Frontend: on `ExamsPage.tsx`, add an "Edit" action that opens the existing builder with the exam loaded. After start, locked fields are disabled with a short explanation.

Acceptance criteria:
- [ ] Tests for edits before start, a text edit after start, and a rejected answer change after start.
- [ ] Screenshot in the PR.

### EXAM-02: Fix answers after start with regrading

- Parent: Exams and assessments
- Labels: `backend`, `frontend`, `exams`
- Size: M (2 points)
- Blocked by: EXAM-01

Tasks:
- Backend: after start, allow changing the correct answer and marks. In the same database transaction, recompute `score` for every submission using `shared/src/util/grading.ts`. The number of questions stays locked.
- Frontend: unlock those fields after start and warn that submissions will be regraded, showing how many.

Open question for instructor: confirm that adding or removing questions after start should stay blocked.

Acceptance criteria:
- [ ] Test: change the correct answer of one question and confirm scores update.

### EXAM-03: Question types in the data model

- Parent: Exams and assessments
- Labels: `shared`, `backend`, `frontend`, `exams`
- Size: M (2 points)
- Blocked by: none

Context: `Question` in `shared/src/types/exam.ts` has a single `answer` index.

Tasks:
- Add a `type` field. For now the only value is `'single'`. Write `Question` as a TypeScript union so EXAM-04 and EXAM-05 can add new members.
- Stored questions without `type` are read as `'single'`. Do not rewrite old rows.
- Update the `joi` schema and the builder so new questions are saved with `type: 'single'`. No visible UI change.

Acceptance criteria:
- [ ] Old exams load and grade exactly as before. Test this.

### EXAM-04: Multiple-answer questions

- Parent: Exams and assessments
- Labels: `shared`, `backend`, `frontend`, `exams`
- Size: L (3 points)
- Blocked by: EXAM-03

Tasks:
- Shared: add the `'multiple'` type with `answers: number[]`. In `grading.ts`, full marks only when the selected set exactly matches the correct set. Allow an answer to be a list of indexes in `SubmitExamInput`.
- Backend: validate the new shape on create, edit, and submit.
- Frontend: builder lets the instructor choose the type and tick several correct options. The exam page shows checkboxes and says "Select all that apply".

Open question for instructor: is partial credit wanted? Default is all or nothing.

Acceptance criteria:
- [ ] Unit tests: exact match, missing one, one extra, none selected.
- [ ] Screenshots of builder and exam page.

### EXAM-05: Short text questions

- Parent: Exams and assessments
- Labels: `shared`, `backend`, `frontend`, `exams`
- Size: L (3 points)
- Blocked by: EXAM-03

Tasks:
- Shared: add the `'short'` type with `accepted: string[]`. Grade by comparing after trimming spaces and ignoring case.
- Backend: validate on create, edit, and submit. Reject answers longer than 200 characters.
- Frontend: builder takes one or more accepted answers. The exam page shows a single-line text input.

Acceptance criteria:
- [ ] Unit tests for case, extra spaces, and an empty answer.
- [ ] Screenshots of builder and exam page.

### EXAM-06: Code snippets in questions and options

- Parent: Exams and assessments
- Labels: `frontend`, `exams`
- Size: M (2 points)
- Blocked by: none

Context: `react-markdown` is already installed and used for the exam story.

Tasks:
- Render question text and options as markdown so fenced code blocks display in a monospace font and keep spacing.
- The builder shows a live preview.

Open question for instructor: does "code snippets" mean only showing code inside questions (this issue), or also students writing code as an answer? Writing code would need manual grading and would be a separate issue.

Acceptance criteria:
- [ ] A question with a PHP or JavaScript block renders correctly. Screenshot in the PR.
- [ ] No raw HTML is rendered from markdown (keep the safe default).

### EXAM-07: Shuffle questions per student

- Parent: Exams and assessments
- Labels: `shared`, `backend`, `frontend`, `database`, `exams`
- Size: L (3 points)
- Blocked by: AUTH-13

Tasks:
- Backend: add `shuffle_questions` (default false) to exams with a migration. Accept it in create and edit.
- Shared: add a function that returns a stable order from a seed (exam id plus student id), so a student who reloads sees the same order.
- Backend: the exam endpoint returns questions in the student's order. On submit, map answers back to the original order before grading and saving, so stored answers are always in original order.
- Frontend: a checkbox in the builder, and the setting shown in the exams list.

Acceptance criteria:
- [ ] Unit test: same seed gives the same order, different seeds give different orders for a 10-question exam.
- [ ] Test: a student who answers everything correctly in shuffled order gets full marks.

### EXAM-08: Shuffle options per student

- Parent: Exams and assessments
- Labels: `backend`, `frontend`, `database`, `exams`
- Size: M (2 points)
- Blocked by: EXAM-07

Tasks:
- Same as EXAM-07, for the options inside each question: a `shuffle_options` flag, a stable per-student order using the same helper, mapping back on submit, and a checkbox in the builder.
- Must work for every question type that exists when you start.

Acceptance criteria:
- [ ] Test: a student who picks every correct option in shuffled order gets full marks.

### EXAM-09: Item analysis

- Parent: Exams and assessments
- Labels: `backend`, `shared`, `frontend`, `exams`
- Size: L (3 points)
- Blocked by: none

Tasks:
- Backend: add `GET /api/exams/:id/analysis` (admin only). For each question return the number answered, percent correct, and how many picked each option.
- Frontend: from the submissions page, link to an analysis view with one row per question. Highlight questions where fewer than 30% or more than 95% answered correctly.

Acceptance criteria:
- [ ] Tests with a small set of fake submissions and hand-checked numbers.
- [ ] Screenshot in the PR.

### EXAM-10: End-to-end test for question types

- Parent: Exams and assessments
- Labels: `testing`
- Size: S (1 point)
- Blocked by: EXAM-04, EXAM-05, AUTH-13

Tasks:
- Extend `tests/e2e/exams.spec.ts` to create an exam with one question of each type, take it as a student, and check the score.

Acceptance criteria:
- [ ] Passes with `npm run test:e2e`.

---

## EPIC: Project checkpoint marks

The instructor records rubric-based marks for every project checkpoint, per student, with feedback.

### CP-01: Checkpoint and rubric schema

- Parent: Project checkpoint marks
- Labels: `backend`, `shared`, `database`, `foundation`
- Size: L (3 points)
- Blocked by: TERM-01

Tasks:
- Add entities and one migration for:
  - `checkpoints`: `id`, `semester_id`, `name`, `position`
  - `rubric_items`: `id`, `checkpoint_id`, `name`, `max_marks`, `position`
  - `checkpoint_marks`: `id`, `rubric_item_id`, `student_id`, `marks`. Unique on item and student.
  - `checkpoint_comments`: `id`, `checkpoint_id`, `student_id`, `comment`. Unique on checkpoint and student.
- Use foreign keys so deleting a checkpoint cannot leave orphan rows.
- Add `shared/src/types/checkpoint.ts` with the row types and a helper that computes a checkpoint's max total from its items.

Acceptance criteria:
- [ ] Migration runs and reverts cleanly.
- [ ] Unit test for the total helper.

### CP-02: Manage checkpoints

- Parent: Project checkpoint marks
- Labels: `backend`, `shared`, `frontend`, `checkpoints`
- Size: L (3 points)
- Blocked by: CP-01

Tasks:
- Backend: admin routes to list checkpoints for a semester (with items and max total), create, rename, and delete. Deleting a checkpoint with marks requires `?confirm=true`. Without it, return 409 with the number of marks that would be lost.
- Frontend: new instructor page that lists checkpoints with their totals. Create, rename, and delete, with the 409 warning shown in a dialog. Add a nav link.

Acceptance criteria:
- [ ] Tests for each route and the 409 case.
- [ ] Screenshot in the PR.

### CP-03: Rubric editor

- Parent: Project checkpoint marks
- Labels: `backend`, `frontend`, `checkpoints`
- Size: L (3 points)
- Blocked by: CP-02

Tasks:
- Backend: admin routes to add, rename, change max marks, and delete a rubric item. Deleting an item with marks returns 409 without `confirm`. Lowering max marks below a mark already given is rejected with the list of affected students.
- Frontend: inside a checkpoint, list rubric items with name and max marks. Add, rename, change max, delete. Show the checkpoint total as items change. Deleting an item with marks shows how many marks will be lost and asks for confirmation.

Acceptance criteria:
- [ ] Tests for each rule.
- [ ] Screenshot of the warning in the PR.

### CP-04: Reorder checkpoints and rubric items

- Parent: Project checkpoint marks
- Labels: `backend`, `frontend`, `checkpoints`
- Size: M (2 points)
- Blocked by: CP-03

Tasks:
- Backend: a route that takes the full ordered list of ids and rewrites `position` in one transaction. Reject lists that are missing ids or contain ids from elsewhere.
- Frontend: up and down buttons for each checkpoint and item. No drag-and-drop library. Buttons work with the keyboard and have accessible labels.

Acceptance criteria:
- [ ] Tests for a valid reorder and both invalid cases.
- [ ] Order persists after reload.

### CP-05: Marks entry grid

- Parent: Project checkpoint marks
- Labels: `backend`, `shared`, `frontend`, `checkpoints`
- Size: L (3 points)
- Blocked by: CP-03, TERM-05

Tasks:
- Backend: `GET /api/checkpoints/:id/marks?section_id=` returns enrolled students, rubric items, marks, and totals. `PUT /api/checkpoints/:id/marks` saves many cells at once. Each mark must be between 0 and the item's max. Allow half marks. Empty cells mean "not graded", not zero.
- Frontend: students as rows, rubric items as columns, a computed total column at the end. Filter by section. Save changed cells with one request. Show unsaved changes and warn before leaving with unsaved changes. Mark invalid cells before saving.

Acceptance criteria:
- [ ] Tests for a valid save, a mark above max, a negative mark, and a student not enrolled.
- [ ] Works for 25 students and 6 items without lag. Screenshot in the PR.

### CP-06: Keyboard navigation in the marks grid

- Parent: Project checkpoint marks
- Labels: `frontend`, `checkpoints`, `accessibility`
- Size: S (1 point)
- Blocked by: CP-05

Tasks:
- Arrow keys and Enter move between cells like a spreadsheet. Tab still works.

Acceptance criteria:
- [ ] Short screen recording in the PR.

### CP-07: Feedback comments

- Parent: Project checkpoint marks
- Labels: `backend`, `frontend`, `checkpoints`
- Size: M (2 points)
- Blocked by: CP-05

Tasks:
- Backend: `PUT /api/checkpoints/:id/comments/:studentId` with `{ comment }`. Empty comment deletes it. Limit length. Include comments in the marks grid response.
- Frontend: a comment button per row in the grid that opens a text area. Show an icon when a comment exists.

Acceptance criteria:
- [ ] Tests for create, update, and delete.
- [ ] Screenshot in the PR.

### CP-08: Default checkpoints for a new semester

- Parent: Project checkpoint marks
- Labels: `backend`, `frontend`, `checkpoints`
- Size: M (2 points)
- Blocked by: CP-02, TERM-02

Tasks:
- Backend: when a semester is created, optionally copy checkpoints and rubric items from another semester. If none is chosen, create Soft Checkpoint 1, Checkpoint 1, Checkpoint 2, Checkpoint 3, and Final Evaluation, each with the example rubric from `docs/feature-gaps.md`.
- Frontend: on the create semester form, a "Copy checkpoints from" dropdown.

Acceptance criteria:
- [ ] Tests for both paths.

### CP-09: Export checkpoint marks

- Parent: Project checkpoint marks
- Labels: `backend`, `frontend`, `checkpoints`
- Size: S (1 point)
- Blocked by: CP-07

Context: `write-excel-file` is already used in `backend/src/routes/sessions/export.ts` and `exams/export.ts`.

Tasks:
- Backend: `GET /api/checkpoints/:id/export` downloads an Excel file with one row per student, one column per rubric item, total, and comment. Follow the existing export routes.
- Frontend: a "Download" button on the marks grid.

Acceptance criteria:
- [ ] Test checks the response headers and row count.

### CP-10: Rubric change safety tests

- Parent: Project checkpoint marks
- Labels: `testing`, `checkpoints`
- Size: S (1 point)
- Blocked by: CP-04, CP-05

Tasks:
- Add focused backend tests in `tests/backend/routes/checkpoints.test.ts` proving no marks are lost silently: rename keeps marks, reorder keeps marks, delete without confirm keeps marks, lowering max below a given mark is rejected.

Acceptance criteria:
- [ ] All four cases covered.

### CP-11: End-to-end test for marks entry

- Parent: Project checkpoint marks
- Labels: `testing`
- Size: M (2 points)
- Blocked by: CP-05

Tasks:
- Add a Playwright test: create a checkpoint, add items, enter marks for two students, reload, and check totals.

Acceptance criteria:
- [ ] Passes with `npm run test:e2e`.

---

## EPIC: Assignments and teams

Instructors create assignments with deadlines. Students and teams submit links. Team work is graded once and can be adjusted per person.

### ASG-01: Assignments schema

- Parent: Assignments and teams
- Labels: `backend`, `shared`, `database`, `foundation`
- Size: M (2 points)
- Blocked by: TERM-01

Tasks:
- Add `AssignmentEntity`: `id`, `semester_id`, `title`, `description` (markdown), `due_at`, `max_marks`, `is_team` (boolean), `submission_type` (`link` or `file`), `created_at`. Add the shared type.

Acceptance criteria:
- [ ] Migration runs and reverts cleanly.

### ASG-02: Manage assignments

- Parent: Assignments and teams
- Labels: `backend`, `frontend`, `assignments`
- Size: L (3 points)
- Blocked by: ASG-01

Tasks:
- Backend: admin routes to list, create, update, and delete. Students can list and read assignments for their semester. Deleting an assignment with submissions requires confirmation like CP-02.
- Frontend: instructor page listing assignments with due dates. Create and edit with a markdown description and preview. Add a nav link.

Acceptance criteria:
- [ ] Tests for each route and each role.
- [ ] Screenshot in the PR.

### ASG-03: Late policy

- Parent: Assignments and teams
- Labels: `backend`, `shared`, `frontend`, `assignments`
- Size: M (2 points)
- Blocked by: ASG-02

Tasks:
- Backend: add `late_penalty_percent_per_day` (default 0) and `hard_cutoff_at` (nullable) to assignments.
- Shared: a function that takes due date, submit time, and policy, and returns whether the submission is allowed and the penalty percent.
- Frontend: the two fields on the assignment form, and the policy shown on the assignment list.

Open question for instructor: what late policy should the course use (penalty per day, maximum penalty, hard cutoff)? Build the configurable version and keep zero penalty as the default until this is answered.

Acceptance criteria:
- [ ] Unit tests: on time, one minute late, two days late, after the cutoff.

### ASG-04: Teams schema

- Parent: Assignments and teams
- Labels: `backend`, `shared`, `database`, `foundation`
- Size: M (2 points)
- Blocked by: TERM-04

Tasks:
- Add `teams` (`id`, `semester_id`, `section_id`, `name`, `repo_url` nullable) and `team_members` (`team_id`, `student_id`). Add shared types.
- A student can be in at most one team per semester. Enforce it in code and test it.

Acceptance criteria:
- [ ] Migration runs and reverts cleanly.

### ASG-05: Team formation

- Parent: Assignments and teams
- Labels: `backend`, `frontend`, `teams`
- Size: L (3 points)
- Blocked by: ASG-04, AUTH-10

Tasks:
- Backend: admin routes to list teams per section, create, rename, delete, add member, and remove member. Members must be enrolled in the team's section.
- Frontend: instructor page to pick a section, see students without a team, create teams of two, and move students between teams.
- Frontend: the student home page shows the student's team and teammate.

Acceptance criteria:
- [ ] Tests for each route and for adding a student who is already in a team.
- [ ] Screenshot in the PR.

### ASG-06: Submissions schema

- Parent: Assignments and teams
- Labels: `backend`, `shared`, `database`
- Size: M (2 points)
- Blocked by: ASG-01, ASG-04

Tasks:
- Add `AssignmentSubmissionEntity`: `id`, `assignment_id`, `student_id` (nullable), `team_id` (nullable), `url`, `file_path` (nullable), `submitted_at`, `penalty_percent`, `marks` (nullable), `feedback` (nullable). Add the shared type.
- Exactly one of `student_id` or `team_id` is set. Enforce it in code and test it.

Acceptance criteria:
- [ ] Migration runs and reverts cleanly.

### ASG-07: Students submit a link

- Parent: Assignments and teams
- Labels: `backend`, `frontend`, `assignments`, `security`
- Size: L (3 points)
- Blocked by: ASG-03, ASG-06, AUTH-07, AUTH-10

Tasks:
- Backend: `POST /api/assignments/:id/submission` with `{ url }` for individual assignments. Resubmitting before the deadline replaces the earlier one. Accept only `https` URLs. Apply the late policy and save the penalty.
- Frontend: student "Assignments" page and nav link with due date and status (not submitted, submitted, late). A detail page with the description and a link form. Team assignments are listed but marked "Team submission coming soon" until ASG-10.

Acceptance criteria:
- [ ] Tests for a valid link, a `javascript:` link, a late submission, and one after the hard cutoff.
- [ ] Screenshots of each status.

### ASG-08: Grade individual submissions

- Parent: Assignments and teams
- Labels: `backend`, `frontend`, `assignments`
- Size: M (2 points)
- Blocked by: ASG-07

Tasks:
- Backend: admin route to set marks and feedback on a submission. Marks must be between 0 and `max_marks`.
- Frontend: instructor page lists submissions with the link, late flag, and penalty, with editable marks and feedback. The student detail page shows marks and feedback once graded.

Acceptance criteria:
- [ ] Backend tests and screenshots.

### ASG-09: File upload submissions

- Parent: Assignments and teams
- Labels: `backend`, `frontend`, `assignments`, `security`
- Size: L (3 points)
- Blocked by: ASG-07

Open question for instructor: are file uploads needed, or are links (GitHub repo, PR URL, deployed URL) enough? Uploads likely need a new dependency such as `multer`, which needs approval. Do not start until this is answered.

Tasks (if approved):
- Backend: accept one file per submission with a size limit and an allow list of file types. Store files outside the web root with generated names. Never use the original file name as the path. Only the owner and instructors can download the file.
- Frontend: a file input on the student detail page for `file` assignments, and a download link on the instructor page.

Acceptance criteria:
- [ ] Tests for too-large files, wrong type, and another student trying to download.

### ASG-10: Team submissions

- Parent: Assignments and teams
- Labels: `backend`, `frontend`, `assignments`, `teams`
- Size: M (2 points)
- Blocked by: ASG-05, ASG-08

Tasks:
- Backend: for `is_team` assignments, any member can submit and the submission belongs to the team. Either member can see and replace it before the deadline.
- Frontend: remove the "coming soon" note. The student page says the submission is shared with the teammate. The instructor list shows the team name.

Acceptance criteria:
- [ ] Tests: member A submits, member B sees it, a student from another team cannot.

### ASG-11: Team grading with individual adjustment

- Parent: Assignments and teams
- Labels: `backend`, `shared`, `frontend`, `assignments`, `teams`
- Size: L (3 points)
- Blocked by: ASG-10

Tasks:
- Backend: add `assignment_adjustments` (`submission_id`, `student_id`, `adjustment`, `reason`).
- Shared: a student's final mark is the team mark plus their adjustment, kept between 0 and `max_marks`. Use this function everywhere marks are shown.
- Frontend: for team assignments, enter one team mark, then an optional adjustment and reason per member. Show each member's final mark. Students see their own final mark.

Acceptance criteria:
- [ ] Unit tests for positive, negative, and out-of-range adjustments.
- [ ] Screenshot in the PR.

### ASG-12: End-to-end test for assignments

- Parent: Assignments and teams
- Labels: `testing`
- Size: M (2 points)
- Blocked by: ASG-11, AUTH-11

Tasks:
- The instructor creates a team assignment, a student submits a link, the instructor grades with an adjustment, and the student sees the final mark.

Acceptance criteria:
- [ ] Passes with `npm run test:e2e`.

---

## EPIC: Course content and calendar

Students find lab material, setup guides, and important dates in one place.

### CONT-01: Labs and materials schema

- Parent: Course content and calendar
- Labels: `backend`, `shared`, `database`, `content`
- Size: M (2 points)
- Blocked by: TERM-01

Tasks:
- Add `labs` (`id`, `semester_id`, `phase`, `number`, `title`, `topics` as markdown, `week`) and `materials` (`id`, `lab_id` nullable, `category`, `title`, `url`, `position`). Add shared types.
- A material with no `lab_id` belongs to the general resource library.

Acceptance criteria:
- [ ] Migration runs and reverts cleanly.

### CONT-02: Seed the curriculum

- Parent: Course content and calendar
- Labels: `backend`, `content`
- Size: S (1 point)
- Blocked by: CONT-01

Tasks:
- Add a script (like `backend/scripts/seed-demo.ts`) that creates Lab 1 to Lab 7 grouped into the four phases, with topics from the course curriculum. Running it twice must not create duplicates.

Acceptance criteria:
- [ ] Script is idempotent. Test it or describe how you checked.

### CONT-03: Manage course content

- Parent: Course content and calendar
- Labels: `backend`, `frontend`, `content`
- Size: L (3 points)
- Blocked by: CONT-01

Tasks:
- Backend: admin routes to manage labs and materials. Read routes for signed-in users. Material URLs must be `https`.
- Frontend: instructor page to edit each lab's title, week, and topics, and to add, reorder, and remove materials.

Acceptance criteria:
- [ ] Tests for each route and each role.
- [ ] Screenshot in the PR.

### CONT-04: Curriculum page for students

- Parent: Course content and calendar
- Labels: `frontend`, `content`
- Size: M (2 points)
- Blocked by: CONT-03, AUTH-10

Tasks:
- Show phases, then labs inside each phase, with topics and materials. Highlight the lab for the current week. Add a nav link.

Acceptance criteria:
- [ ] Readable on a phone screen. Screenshot at mobile width.

### CONT-05: Resource library page

- Parent: Course content and calendar
- Labels: `frontend`, `content`
- Size: S (1 point)
- Blocked by: CONT-03, AUTH-10

Tasks:
- List general materials grouped by category (for example Laravel, Docker, Nginx, CI/CD), with a text filter. Add a nav link for both roles.

Acceptance criteria:
- [ ] Screenshot in the PR.

### CONT-06: Calendar events

- Parent: Course content and calendar
- Labels: `backend`, `shared`, `frontend`, `database`, `calendar`
- Size: L (3 points)
- Blocked by: TERM-03

Tasks:
- Backend: add `calendar_events` (`id`, `semester_id`, `section_id` nullable, `title`, `starts_at`, `ends_at`, `kind`: `lab`, `deadline`, `exam`, `other`). Admin routes to manage events.
- Frontend: instructor page to add, edit, and delete events as a simple list.

Acceptance criteria:
- [ ] Tests for each route.
- [ ] Screenshot in the PR.

### CONT-07: Calendar page

- Parent: Course content and calendar
- Labels: `backend`, `frontend`, `calendar`
- Size: L (3 points)
- Blocked by: CONT-06, ASG-02, TERM-07, AUTH-10

Tasks:
- Backend: `GET /api/calendar?from=&to=` returns manual events plus assignment due dates and exam windows for the user's section. Read assignments and exams when building the feed. Do not copy them into the events table.
- Frontend: month view built with CSS grid, with no calendar library. Different colour per kind plus a text label, so colour is not the only signal. A list view for small screens.

Acceptance criteria:
- [ ] Backend test with one item from each source.
- [ ] Screenshots of month and list views.

### CONT-08: Calendar export (.ics)

- Parent: Course content and calendar
- Labels: `backend`, `frontend`, `calendar`
- Size: S (1 point)
- Blocked by: CONT-07

Tasks:
- Backend: `GET /api/calendar.ics` returns the same events in iCalendar format, written by hand (it is plain text).
- Frontend: an "Add to my calendar" link on the calendar page.

Acceptance criteria:
- [ ] Test checks one `VEVENT` per event and valid date formats.

---

## EPIC: Reporting and gradebook

Section-level numbers, trends, at-risk students, and a full gradebook export.

### REP-01: Section analytics

- Parent: Reporting and gradebook
- Labels: `backend`, `shared`, `frontend`, `reporting`
- Size: L (3 points)
- Blocked by: TERM-08, CP-05

Tasks:
- Backend: `GET /api/reports/sections?semester_id=` returns, per section: student count, average attendance, average exam score (percent), and average checkpoint total (percent).
- Frontend: a new reports page with a table of sections and their averages. Clicking a section filters the rest of the page. Add a nav link.

Acceptance criteria:
- [ ] Tests with hand-checked numbers for two sections.
- [ ] Screenshot in the PR.

### REP-02: Attendance trend chart

- Parent: Reporting and gradebook
- Labels: `backend`, `frontend`, `reporting`, `attendance`
- Size: L (3 points)
- Blocked by: REP-01

Tasks:
- Backend: `GET /api/reports/attendance-trend?section_id=` returns one point per closed session: date and percent present.
- Frontend: a line chart on the reports page drawn with inline SVG, with no chart library. A dashed line at 70%. Labelled axes. A hidden data table for screen readers.

Acceptance criteria:
- [ ] Backend tests for an empty semester and a few sessions.
- [ ] Screenshot in the PR.

### REP-03: At-risk rules

- Parent: Reporting and gradebook
- Labels: `shared`, `reporting`
- Size: S (1 point)
- Blocked by: ATT-01

Tasks:
- Add a shared function that takes a student's attendance percent, exam average, and checkpoint average, and returns the reasons they are at risk (empty means not at risk).
- Start with attendance below 70%. Put the other thresholds in constants.

Open question for instructor: what exam and checkpoint averages should count as at risk?

Acceptance criteria:
- [ ] Unit tests for each rule and for combinations.

### REP-04: At-risk students

- Parent: Reporting and gradebook
- Labels: `backend`, `frontend`, `reporting`
- Size: M (2 points)
- Blocked by: REP-01, REP-03

Tasks:
- Backend: `GET /api/reports/at-risk?section_id=` returns students with their reasons.
- Frontend: a list on the reports page with the reasons as tags.

Acceptance criteria:
- [ ] Backend tests and a screenshot.

### REP-05: Gradebook

- Parent: Reporting and gradebook
- Labels: `backend`, `shared`, `frontend`, `reporting`
- Size: L (3 points)
- Blocked by: REP-01, ASG-11

Tasks:
- Backend: `GET /api/reports/gradebook?semester_id=&section_id=` returns one row per student: roll number, name, section, attendance percent, each exam score, each checkpoint total, and each assignment final mark. Missing marks stay empty, not zero.
- Frontend: a wide table with sticky first columns (roll number, name) and horizontal scroll. Filter by section. Sort by any column.

Acceptance criteria:
- [ ] Tests with a small fake semester.
- [ ] Works for 140 students. Screenshot in the PR.

### REP-06: Gradebook export (CSV and Excel)

- Parent: Reporting and gradebook
- Labels: `backend`, `frontend`, `reporting`, `security`
- Size: M (2 points)
- Blocked by: REP-05

Tasks:
- Backend: `GET /api/reports/gradebook.csv` and `GET /api/reports/gradebook.xlsx` with the same columns. Use `write-excel-file` for Excel, following the existing export routes.
- CSV: escape commas, quotes, and new lines. Prevent spreadsheet formula injection by prefixing cells that start with `=`, `+`, `-`, or `@` with a single quote.
- Frontend: two download buttons on the gradebook page.

Acceptance criteria:
- [ ] Tests for escaping, a name that starts with `=`, and Excel headers and row count.

### REP-07: University result system format

- Parent: Reporting and gradebook
- Labels: `backend`, `frontend`, `reporting`
- Size: M (2 points)
- Blocked by: REP-06

Open question for instructor: the university result system's import format is not known yet. The instructor will attach a blank template to this issue. Do not start until it is attached, and do not guess the columns.

Tasks:
- Backend: an export that matches the template exactly (column order, headers, number format).
- Frontend: a third download option on the gradebook page.

Acceptance criteria:
- [ ] Output opens in the template's expected tool without changes.

---

## EPIC: GitHub activity

The instructor sees each team's pull requests and commits without leaving the portal.

### GH-01: Team repository link

- Parent: GitHub activity
- Labels: `backend`, `frontend`, `teams`
- Size: S (1 point)
- Blocked by: ASG-05

Tasks:
- Backend: let the instructor and team members set `repo_url` on a team. Accept only `https://github.com/<owner>/<repo>` and store owner and repo separately.
- Frontend: a repo field on the team formation page and on the student home page.

Acceptance criteria:
- [ ] Tests for valid and invalid URLs.

### GH-02: GitHub API client

- Parent: GitHub activity
- Labels: `backend`, `integration`, `security`
- Size: M (2 points)
- Blocked by: none

Tasks:
- A small module in `backend/src/util/github.ts` that calls the GitHub REST API with `fetch` and a token from `GITHUB_TOKEN`. Add the placeholder to `.env.example`.
- Handle 404, 401, and rate-limit responses with clear errors. Do not add Octokit.
- The token must never be sent to the frontend or written to logs.

Acceptance criteria:
- [ ] Tests with `fetch` mocked for each error case.

### GH-03: Team pull requests

- Parent: GitHub activity
- Labels: `backend`, `frontend`, `integration`
- Size: L (3 points)
- Blocked by: GH-01, GH-02

Tasks:
- Backend: `GET /api/teams/:id/github/pulls` returns open and merged PRs with author, title, and created and merged dates. Cache results in memory for a few minutes so 70 teams do not hit the rate limit.
- Frontend: an instructor page listing teams with PR counts and last activity. Clicking a team shows its PR list. A clear message when a team has no repo set.

Acceptance criteria:
- [ ] Test shows a second call within the cache window does not call GitHub.
- [ ] Screenshot in the PR.

### GH-04: Commits per member

- Parent: GitHub activity
- Labels: `backend`, `frontend`, `database`, `integration`
- Size: M (2 points)
- Blocked by: GH-03

Tasks:
- Backend: add an optional `github_username` to users. `GET /api/teams/:id/github/commits` returns commit counts per GitHub author on the default branch, matched to students where possible.
- Frontend: students can set their GitHub username on their home page. The team activity page shows commits per member.

Acceptance criteria:
- [ ] Tests with mocked data, including commits from unknown authors.

---

## Suggested order

Each wave can start once every issue in the earlier waves that it depends on is merged. Issues in the same wave can be worked on at the same time.

- Wave 1: AUTH-01, AUTH-02, AUTH-03, TERM-01, ATT-01, EXAM-01, EXAM-03, EXAM-06, EXAM-09, GH-02
- Wave 2: AUTH-04, TERM-02, TERM-03, TERM-07, ATT-03, ATT-04, EXAM-02, EXAM-04, EXAM-05, CP-01, ASG-01, CONT-01, REP-03
- Wave 3: AUTH-05, AUTH-06, AUTH-09, TERM-04, CP-02, ASG-02, CONT-02, CONT-03, CONT-06
- Wave 4: AUTH-07, AUTH-08, AUTH-10, AUTH-11, TERM-05, TERM-06, CP-03, CP-08, ASG-03, ASG-04
- Wave 5: AUTH-12, AUTH-13, AUTH-14, AUTH-15, TERM-08, TERM-10, TERM-12, ATT-02, CP-04, CP-05, ASG-05, ASG-06, CONT-04, CONT-05, CONT-07
- Wave 6: AUTH-17, TERM-09, TERM-11, ATT-05, EXAM-07, EXAM-10, CP-06, CP-07, CP-10, CP-11, ASG-07, CONT-08, REP-01, GH-01
- Wave 7: AUTH-16, TERM-13, TERM-14, EXAM-08, CP-09, ASG-08, ASG-09, REP-02, REP-04, GH-03
- Wave 8: TERM-15, ASG-10, GH-04
- Wave 9: TERM-16, ASG-11
- Wave 10: ASG-12, REP-05
- Wave 11: REP-06
- Wave 12: REP-07
