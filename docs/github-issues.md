# GitHub issues: CSE 3100 Student Management Portal

This file lists the issues for the next semester. Each section below is a parent issue (an epic). Each `###` entry under it is a sub-issue that one student owns. The features come from [feature-gaps.md](feature-gaps.md).

Total: 114 sub-issues across 10 epics, 235 points.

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

## Labels, sizes, and points

Only these labels are used:

| Label | Meaning |
| ----- | ------- |
| `backend` | Changes in `backend` or `shared` (routes, entities, migrations, shared types and utilities) |
| `frontend` | Changes in `frontend` |
| `test` | The main work is tests (end-to-end tests or test tooling) |
| `easy` | Size S, 1 point, about a day of work |
| `medium` | Size M, 2 points, a few days of work |
| `hard` | Size L, 3 points, a full feature across workspaces, about a week of work |
| `critical` | Foundation work that many other issues are blocked by. Review and merge these first |

Every issue has exactly one of `easy`, `medium`, or `hard`.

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

Students sign in with Google, link their account to their roll number once, and then see only their own data. Attendance and exams stop trusting a roll number typed into a form, so nobody can mark attendance or submit an exam on behalf of another student.

This work benefits students, who get their own attendance, exam results and marks in one place, and the instructor, who gets attendance and exam data that can be trusted. It also introduces the roles and sign-in that other parts of the project build on.

Sub-issues in the suggested working order:

- AUTH-01: Replace the admin flag with roles
- AUTH-02: Google OAuth setup guide and config
- AUTH-03: Users table
- AUTH-04: Sign in with Google
- AUTH-05: Restrict sign-in to allowed email domains
- AUTH-06: Link account to roll number
- AUTH-09: Sign out for students
- AUTH-07: requireStudent middleware
- AUTH-08: Instructor can unlink a student account
- AUTH-10: Role-based route guards and student home
- AUTH-11: Test-only sign-in for end-to-end tests
- AUTH-12: Attendance marking requires sign-in
- AUTH-13: Exams require sign-in
- AUTH-14: My attendance
- AUTH-15: My exam results
- AUTH-17: End-to-end test for the student flow
- AUTH-16: My checkpoint marks

Read docs/github-issues.md before you pick an issue. It explains how issues are cut, the branch and pull request workflow, the definition of done, and the database migration rules. Each issue lists what must be merged before yours can be reviewed.

### AUTH-01: Replace the admin flag with roles

- Parent: Student accounts and roles
- Labels: `backend`, `frontend`, `medium`, `critical`
- Size: M (2 points)
- Blocked by: none

#### Summary
Today the app only knows one kind of signed-in person, the instructor, and stores that as a true/false flag called `is_admin`. Students will soon be able to sign in too, so the app needs a proper role. This issue replaces the flag with a `role` value and keeps everything the instructor does working exactly as before. Many later issues build on this, so please review and merge it early.

#### Background
A role says what a signed-in person is allowed to do. Here there are two roles, `admin` (the instructor) and `student`. A visitor who is not signed in has no role, which we write as `null`.

How it works today:
- `backend/src/routes/auth/login.ts` checks the instructor username and password from env variables, then sets `req.session.is_admin = true`.
- `authenticate` in `backend/src/middleware/auth.ts` runs on every request and copies that flag into `req.user = { is_admin: boolean }`.
- `requireAdmin` in the same file answers 401 `Not authenticated` unless `req.user.is_admin` is true.
- `backend/src/types/express.d.ts` declares the type of `req.user` and of the session data.
- `GET /api/me` (`backend/src/routes/auth/me.ts`) returns `{ is_admin }`. The type is `AuthUser`/`MeResponse` in `shared/src/types/auth.ts`.
- `frontend/src/App.tsx` calls `api.me()` and keeps `isAdmin` in state for `ProtectedRoute`.

Sessions are stored in the database (`auth_sessions` table), so a session created before your change still contains `is_admin: true` and no `role`.

#### What to build
Shared
1. In `shared/src/types/auth.ts`, change `AuthUser` to `{ role: 'admin' | 'student' | null; user_id: number | null }`. Suggested: also export `type Role = 'admin' | 'student'` and use it in both places.

Backend
2. In `backend/src/types/express.d.ts`, replace `is_admin?: boolean` in `SessionData` with the new session fields. Suggested names: `role?: Role` and `user_id?: number`.
3. In `login.ts`, set `req.session.role = 'admin'` instead of `is_admin = true`. The instructor has no row in a users table, so `user_id` stays unset.
4. In `authenticate`, build `req.user` from the session. Only accept the known values: anything else becomes `role: null`, and a missing or non-number `user_id` becomes `null`.
5. Rewrite `requireAdmin` so it allows only `req.user.role === 'admin'`. Keep the 401 and the message `Not authenticated`.
6. `GET /api/me` returns `{ role, user_id }`. A visitor who is not signed in gets `{ role: null, user_id: null }`.

Frontend
7. In `frontend/src/App.tsx`, store the role instead of a boolean (Suggested: `Role | null | undefined`, where `undefined` means "still loading"). `ProtectedRoute` allows the route only when the role is `admin`. `LoginPage` calls `onLogin` after the instructor form succeeds, so set the role to `admin` there.

Tests
8. Update the tests that assert `is_admin`: `tests/backend/middleware.test.ts`, `tests/backend/routes/auth.test.ts` and `tests/backend/app.test.ts` (the two `/api/me` assertions).

#### Edge cases and things to watch
- Instructor sessions that exist in the database when this is deployed will be treated as signed out, because they have `is_admin` but no `role`. The instructor just logs in again. Mention this in the PR description.
- Do not trust a role from the browser. It must only come from the server-side session.
- Keep `req.user` always defined. Other code reads `req.user.role` without checking for `undefined`.
- Search the whole repo for `is_admin` when you finish (`grep -rn is_admin backend frontend shared tests`). Docs that describe the old shape are out of scope.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`.
- Update `tests/backend/middleware.test.ts` so `authenticate` is checked with three sessions: an admin session, a student session (for example `{ role: 'student', user_id: 5 }`) and no session or an empty one. Check `requireAdmin` still rejects a student role and a `null` role.
- Manual: run `npm run dev`, open `/dashboard` while signed out (you are sent to `/login`), log in as the instructor and open every page in the nav. With curl, `curl -i localhost:4000/api/me` should show `"role":null`.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] No code reads `is_admin` any more.
- [ ] Instructor login and all instructor pages work as before.
- [ ] `tests/backend/middleware.test.ts` covers all three role values.

#### Out of scope
- Google sign-in and creating student sessions: AUTH-04.
- A `requireStudent` guard: AUTH-07.
- Student pages, student nav and route guards for students: AUTH-10.

### AUTH-02: Google OAuth setup guide and config

- Parent: Student accounts and roles
- Labels: `backend`, `easy`
- Size: S (1 point)
- Blocked by: none

#### Summary
Students will sign in with Google. For that, Google must know about our app, which means creating an "OAuth client" in Google Cloud Console and giving the backend its ID and secret. This issue writes the step by step guide, adds the new settings to the example env file, and teaches the backend to read them. Nothing in the app uses them yet.

#### Background
OAuth 2.0 lets a user sign in to our app with their Google account without sharing their password with us. Google issues two values for our app: a client ID (public, it identifies the app) and a client secret (private, like a password). The client secret must never be committed to git or pasted in an issue or PR.

Google also needs the exact redirect URI: the URL on our backend where Google sends the user back after sign-in. If the URI in Google Cloud Console and the one the app sends differ by even one character, Google refuses the sign-in.

How config works today:
- `backend/src/env.ts` only calls `dotenv.config()`. It does not export any values yet. Other code reads `process.env.X` directly (for example `backend/src/app.ts` reads `SESSION_SECRET`).
- `backend/.env.example` holds placeholders. Real values live in `backend/.env`, which is ignored by git.
- The Vite dev server (`frontend/vite.config.ts`) proxies `/api` to the backend on port 4000.

#### What to build
1. Create `docs/google-oauth-setup.md` (this file does not exist yet). Cover:
   - Creating a Google Cloud project and the OAuth consent screen. Explain that while the app is in "Testing" mode only listed test users can sign in, and how to add yourself as one.
   - Creating an OAuth client of type "Web application".
   - The redirect URI for local work. Suggested: `http://localhost:5173/api/auth/google/callback` (the Vite port, so the request goes through the proxy). Explain that the route itself is built in AUTH-04.
   - The scopes the app needs: `openid`, `email`, `profile`.
   - Which two values to copy, and where to paste them in `backend/.env`.
   - A short troubleshooting list, starting with `redirect_uri_mismatch`.
   - A note that Google changes its menu names from time to time, with the date you wrote the guide.
2. Add these lines to `backend/.env.example` with obviously fake placeholders: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `ALLOWED_EMAIL_DOMAINS`. Suggested placeholders: `your-client-id.apps.googleusercontent.com`, `your-client-secret`, the local redirect URI above, and `example.edu`. Say in a comment that `ALLOWED_EMAIL_DOMAINS` is comma separated.
3. In `backend/src/env.ts`, read the four values. Suggested: export a function `getGoogleConfig()` that reads `process.env` when it is called (not at import time) and returns `{ clientId, clientSecret, redirectUri, allowedEmailDomains }`. Every field may be `undefined` and `allowedEmailDomains` is a list (split on commas, trimmed, lower case, empty items removed). Reading at call time lets tests set the variables themselves.

#### Edge cases and things to watch
- The app must still start with none of these variables set. Do not throw. AUTH-04 adds the production check.
- Never put a real client ID or secret in the guide, the example file, a test or a screenshot. If you pasted a real secret somewhere by accident, delete the OAuth client secret in Google Cloud Console and create a new one.
- Use only fake or example domains in the guide.
- Production deploys write `backend/.env` from the `API_ENV` repository secret (see `.github/workflows/deploy.yml`). Mention in the guide that the production redirect URI must also be added in Google Cloud Console. Do not change the workflow here.

#### How to test
- `npm run typecheck` and `npm test`.
- Add a small test, Suggested `tests/backend/env.test.ts`, using `vi.stubEnv` (as `tests/backend/app.test.ts` does): unset variables give `undefined` fields and an empty domain list, and `" Example.edu , other.edu "` becomes `['example.edu', 'other.edu']`.
- Manual: delete the four variables from your `backend/.env`, run `npm run dev` and confirm the backend starts. Ask a classmate to follow the guide from scratch and note where they got stuck.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] A classmate can follow the guide and get a working client without asking you anything.
- [ ] No real IDs or secrets are committed.

#### Out of scope
- The sign-in routes themselves: AUTH-04.
- Making the variables required in production: AUTH-04.
- Using `ALLOWED_EMAIL_DOMAINS` to reject emails: AUTH-05.

### AUTH-03: Users table

- Parent: Student accounts and roles
- Labels: `backend`, `medium`, `critical`
- Size: M (2 points)
- Blocked by: none

#### Summary
The app has no table for people who sign in. This issue adds a `users` table that will hold one row per Google account, with an optional link to a row in `students`. Nothing uses the table yet, so it is safe to merge alone, but several later issues depend on it.

#### Background
Two different things exist and must stay separate:
- A student record (`students` table): created by the instructor, holds roll number, name and section.
- A user (new `users` table): created automatically the first time someone signs in with Google, identified by Google's `sub` value, a stable ID for that Google account. Emails can change, `sub` does not.

A user is linked to a student by `student_id`. It is empty until the student enters their roll number (AUTH-06).

A migration is a file that changes the database structure in a repeatable, reversible way. It has `up()` (apply) and `down()` (undo). A unique constraint makes the database itself refuse duplicates. Here it guarantees one Google account per row and, more importantly, that two accounts can never be linked to the same student, even if two requests arrive at the same time.

Patterns to copy:
- `backend/src/schemas/attendance.ts` and `backend/src/schemas/exam_submissions.ts` for `@ManyToOne`, `@JoinColumn` and `@Unique`.
- `backend/src/schemas/sessions.ts` for text timestamps (`default: () => 'CURRENT_TIMESTAMP'`).
- `backend/src/migrations/1796428800000-InitialSchema.ts` for hand written `CREATE TABLE` statements.

Read the "Database migration rules" in docs/github-issues.md first.

#### What to build
Backend
1. Create `backend/src/schemas/users.ts` (to be created) with `UserEntity`, table name `users`: `id` (integer primary key), `google_sub` (text, unique), `email` (text, unique), `name` (text), `role` (Suggested: `simple-enum` of `'admin' | 'student'`, default `'student'`), `student_id` (integer, nullable, unique, foreign key to `students.id`), `created_at` (text, default `CURRENT_TIMESTAMP`). Spell out every column `type`, as the other entities do.
2. Export it from `backend/src/schemas/index.ts`, both in the named exports and in the `entities` array.
3. Create the migration with `npm run migrate:create -- src/migrations/AddUsers`, then write `up()` and `down()` with plain SQL. Suggested: `ON DELETE SET NULL` on the `student_id` foreign key. Without it, the existing `DELETE /api/students/:id` route (`backend/src/routes/students/remove.ts`) would fail with a server error for any student who has a linked account.
4. In `tests/backend/helpers.ts`, add `UserEntity` to the list that `useTestApp()` clears before each test, and put it before `StudentEntity` so the foreign key does not block clearing.

Shared
5. Add `User` in a new file under `shared/src/types/` (for example `user.ts`) and export it from `shared/src/types/index.ts`. Mirror the columns. Suggested: do not include `google_sub` if it should never reach the browser; decide and say so in the PR.

#### Edge cases and things to watch
- The migration must work on a database that already has data (students, attendance, exams). Creating a new table does, but check by running it on a copy of a seeded database (`npm run seed:demo`).
- Check the filename timestamp of your new migration is larger than every file already in `backend/src/migrations/`. The existing files use fixed timestamps, so a file created today can sort before them. If it does, rename the file and class to a larger number.
- SQLite treats several NULL values as different, so many users with `student_id = NULL` are fine under the unique constraint. Confirm with a test.
- `email` is unique. If an existing email shows up with a new `sub`, AUTH-04 will have to decide what to do. Not your problem here.

#### How to test
- `npm run typecheck`, `npm test`.
- `npm run migrate:run`, then `npm run migrate:show`, then `npm run migrate:revert`, then `npm run migrate:run` again. Run the revert on a database that has student rows.
- Add `users` to the expected table list in `tests/backend/db.test.ts`.
- New tests (Suggested file: `tests/backend/users.test.ts`): two users linked to the same student fails with `SQLITE_CONSTRAINT_UNIQUE`; two users with `student_id` null is allowed; duplicate `google_sub` and duplicate `email` fail; deleting a linked student works and sets `student_id` to null.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Migration runs and reverts cleanly.
- [ ] A test shows two users cannot link to the same student.
- [ ] Deleting a student who has a linked user still works (Suggested, follows from the foreign key choice).

#### Out of scope
- Creating users on sign-in: AUTH-04.
- Linking a user to a roll number: AUTH-06.
- Unlinking: AUTH-08.
- Any admin accounts in this table. The instructor still signs in from env variables.

### AUTH-04: Sign in with Google

- Parent: Student accounts and roles
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: AUTH-01, AUTH-02, AUTH-03

#### Summary
Students sign in with their Google account. The backend sends the browser to Google, Google sends it back with a one time code, and the backend exchanges that code for the student's identity and starts a student session. This is the first real step toward students seeing only their own data. Domain restriction (AUTH-05) and roll number linking (AUTH-06) come after it.

#### Background
This is the OAuth 2.0 authorization code flow, with OpenID Connect on top:
1. The browser goes to `GET /api/auth/google`. We redirect it to Google's authorization URL (`https://accounts.google.com/o/oauth2/v2/auth`) with `client_id`, `redirect_uri`, `response_type=code`, `scope=openid email profile` and a `state` value.
2. The student signs in at Google. Google redirects the browser to our callback with `?code=...&state=...`, or with `?error=access_denied` if they cancel.
3. The backend sends the code to Google's token endpoint (`https://oauth2.googleapis.com/token`) with a server to server POST (form encoded: `code`, `client_id`, `client_secret`, `redirect_uri`, `grant_type=authorization_code`). Google answers with JSON that includes an `id_token`.
4. The `id_token` is a JWT: three base64url parts separated by dots. The middle part is a JSON object of claims such as `sub`, `email`, `email_verified`, `name`, `aud` and `iss`.

What `state` protects against: login CSRF. Without it, an attacker could trick a victim's browser into finishing the attacker's sign-in. We create a random value, remember it in the session, and require Google to send the same value back. It must be single use.

The `id_token` came straight from Google over HTTPS in step 3, so reading its claims without checking the signature is acceptable here. Still check `aud` equals our client ID and `iss` is `https://accounts.google.com` or `accounts.google.com` (Suggested).

Existing code to copy: `backend/src/routes/auth/login.ts` (regenerating the session after login, saving it before replying), `backend/src/util/token.ts` (`generateToken()` for random values) and `resolveSessionSecret()` in `backend/src/app.ts` (refuse to start in production). Use `getGoogleConfig()` from AUTH-02. Session cookies are `sameSite: 'lax'`, which still send the cookie on the redirect back from Google.

#### What to build
Backend
1. `GET /api/auth/google`: if the Google config is missing, answer 503 `Google sign-in is not configured`. Otherwise store a random `state` in the session (Suggested field: `oauth_state`), call `req.session.save` and then redirect (302) to Google.
2. `GET /api/auth/google/callback`:
   - Read and delete the stored `state`. A missing or different `state` redirects to `/login?error=invalid_state`.
   - If Google sent `error`, redirect with `error=google_denied`.
   - Exchange the code with Node's built in `fetch`. A failed request or response redirects with `error=google_failed`.
   - Decode the claims. If `email_verified` is not `true`, redirect with `error=email_not_verified`.
   - Find the user by `google_sub`, or create one with `role: 'student'`. Suggested: update `email` and `name` when they changed.
   - Call `req.session.regenerate`, set `role: 'student'` and `user_id`, save, then redirect. Suggested success target: `/`.
3. Register both routes in `backend/src/app.ts` and add a rate limiter like the one in `login.ts`.
4. In production, refuse to start if `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` or `GOOGLE_REDIRECT_URI` is missing. Follow the `SESSION_SECRET` pattern.
5. Do not add an OAuth library unless the instructor approves it in this issue.

Frontend
6. In `frontend/src/pages/LoginPage.tsx`, add a "Sign in with Google" link to `/api/auth/google` (a normal link, not a `fetch`). Keep the instructor form.
7. Read `error` from the query string and show a readable message for each code above. Unknown codes get a generic message.

Tests
8. Add `tests/backend/routes/auth-google.test.ts`.

#### Edge cases and things to watch
- Never log the code, tokens or client secret.
- Do not put the email or any claim in the redirect URL.
- Do not use `console.log` on the whole token response.
- A second sign-in with the same Google account must reuse the user row, not create another one.
- Until AUTH-10 exists, a signed-in student has no page to land on and is sent back to the login page by the catch all route. Do not build student pages here.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`.
- Mock Google: `vi.spyOn(globalThis, 'fetch')` returning a token response whose `id_token` you build in the test (base64url encode a JSON payload). Set the Google env values with `vi.stubEnv`. Get a real `state` by calling `/api/auth/google` with a supertest agent and reading it from the `Location` header.
- Cover: missing state, wrong state, replayed state, unverified email, token exchange failure, new user, returning user, and the production startup check.
- Manual: follow `docs/google-oauth-setup.md`, click the button, sign in with a test user, and check a new row in `users`.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] A wrong or missing `state` is rejected.
- [ ] Tests cover the callback with Google's token endpoint mocked.
- [ ] Screenshot of the login page and one error state.
- [ ] A used `state` cannot be used a second time.

#### Out of scope
- Rejecting emails by domain: AUTH-05.
- Asking for the roll number: AUTH-06.
- Sign out button for students: AUTH-09.
- Student home page and route guards: AUTH-10.

### AUTH-05: Restrict sign-in to allowed email domains

- Parent: Student accounts and roles
- Labels: `backend`, `frontend`, `easy`
- Size: S (1 point)
- Blocked by: AUTH-04

#### Summary
Only university Google accounts should get in. This issue makes the sign-in callback check the email domain against an allowed list and send everyone else back to the login page with a clear message, without creating a user for them.

#### Background
Google accounts exist for anyone, so a successful Google sign-in proves who someone is, not that they belong to the university. The email domain (the part after `@`) is how we filter.

Two traps:
- Matching with `endsWith` or `includes` lets `evil-example.edu` pass for `example.edu`. Take the part after the last `@` and compare the whole domain.
- Email case differs between systems, so compare in lower case.

Do not rely on Google's `hd` parameter for this. It only hints at which accounts the sign-in screen shows, and a user can change it.

`getGoogleConfig().allowedEmailDomains` from AUTH-02 already gives you a lower case list. The callback is `GET /api/auth/google/callback` from AUTH-04.

#### What to build
Backend
1. In the callback, after the `email_verified` check and before finding or creating a user, take the domain from the email and test it against `allowedEmailDomains`. Suggested: put the check in a small function, for example `isAllowedEmailDomain(email, domains)` in `backend/src/util/`, so it is easy to unit test.
2. On rejection, create no user and no session. Redirect to `/login?error=domain_not_allowed`.
3. Suggested: if `ALLOWED_EMAIL_DOMAINS` is empty or unset, reject everyone (safe default) and say so in the guide `docs/google-oauth-setup.md`. Write the choice in the PR description.

Frontend
4. In `LoginPage.tsx`, add a message for `domain_not_allowed`, for example "Use your university Google account."

#### Edge cases and things to watch
- An email with no `@` or more than one `@` should be rejected, not crash.
- Trim spaces around entries in the env list (already done in `getGoogleConfig()`).
- Subdomains (`cse.example.edu`) do not match `example.edu` unless listed. Keep that exact.
- Do not tell the user which domains are allowed. A generic message is enough.

#### How to test
- `npm run typecheck`, `npm test`.
- Tests (extend `tests/backend/routes/auth-google.test.ts` from AUTH-04, plus a unit test for the function): allowed domain signs in, blocked domain redirects with the error code and `users` stays empty, look-alike `evil-example.edu` is blocked, and `Student1@EXAMPLE.EDU` is allowed.
- Manual: set `ALLOWED_EMAIL_DOMAINS` to something other than your test account's domain and sign in. You should land on `/login` with the message and no new row in `users`.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Tests cover an allowed domain, a blocked domain, a look-alike domain, and mixed case.
- [ ] No user row is created for a rejected email.

#### Out of scope
- The callback itself and the other error codes: AUTH-04.
- Linking to a roll number: AUTH-06.

### AUTH-06: Link account to roll number

- Parent: Student accounts and roles
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: AUTH-04

#### Summary
After a student signs in with Google, the app still does not know which student record is theirs. This issue adds a one time step where the student types their roll number, and the backend links their account to it. After that, the app can trust who the student is without anyone typing a roll number into a form.

#### Background
The instructor creates rows in `students` (roll number, name, section). A signed-in user from AUTH-03 starts with `student_id = null`. Linking means setting `users.student_id` to the matching student's id. The unique constraint from AUTH-03 guarantees one account per student.

The risk is guessing. If the endpoint answered "no such roll number" for one case and "already taken" for another, anyone could probe which roll numbers exist and which are claimed. So both cases must look the same, and attempts must be rate limited.

Existing code to copy:
- `backend/src/routes/attendance/mark.ts` for the Joi body schema (roll number as string or number) and for `rateLimit` with the failure envelope handler.
- `backend/src/routes/exams/submit.ts` for a limiter with a custom `keyGenerator`.
- `backend/src/routes/students/update.ts` for catching `SQLITE_CONSTRAINT_UNIQUE`.
- `backend/src/routes/auth/me.ts` and `shared/src/types/auth.ts` for the `/api/me` response.

The session knows `req.user.user_id` (AUTH-01, AUTH-04). Read the link from the database when you need it.

#### What to build
Backend
1. `POST /api/me/roll-number`, body `{ roll_number }`. Allowed only for `role === 'student'`: not signed in or admin gets 401 `Not authenticated`.
2. If this user already has a `student_id`, answer 409 and do not change anything. Suggested message: `Your account is already linked`. This covers "already linked to self".
3. Look up the student by roll number. If it does not exist, or another user already has it, answer the same status and message. Suggested: 404 `Roll number not found or already linked`.
4. On success set `student_id` and answer 200 with `{ roll_number, name, section }` (Suggested).
5. Two requests at the same moment must not both succeed. Rely on the unique constraint and map `SQLITE_CONSTRAINT_UNIQUE` to the same error as step 3.
6. Rate limit with `express-rate-limit`. Suggested: 5 attempts per minute, keyed by `user_id`. There is no endpoint for students to change the link later.
7. Extend `GET /api/me` with the linked student. Suggested: add `student: { roll_number, name, section } | null` to `MeResponse` in `shared/src/types/auth.ts`. It is `null` for admins, anonymous visitors and unlinked students.

Frontend
8. Add an onboarding page, Suggested path `/onboarding`, with one roll number input and a visible warning that only the instructor can change it later. Add the API call to `frontend/src/api.ts`.
9. States: button disabled and a "Linking..." label while loading, the server error message on failure, and a success state that moves on to the next page.
10. In `frontend/src/App.tsx`, send a signed-in student with no linked roll number to this page after sign-in, and send a linked student who opens it elsewhere. Student pages come in AUTH-10, so Suggested: send linked students to `/`.

#### Edge cases and things to watch
- Roll numbers are stored as text. Convert a numeric body value to a string and trim spaces.
- Do not leak anything extra in errors (for example the email of the other user).
- Use the same Joi message style as other routes: `roll_number is required` for a missing or empty value.
- Limiter state lives for the whole test file. Put the rate limit test last, as `tests/backend/routes/auth.test.ts` does for login.
- Do not read the linked state from the session only. AUTH-08 can clear it while the student is signed in.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`.
- Tests (Suggested `tests/backend/routes/me-roll-number.test.ts`): success, unknown roll number, linked to someone else, already linked to self, not signed in, admin session, and 429 after the limit. Check that the unknown and the taken cases return identical bodies. To create a signed-in student in a test, insert a `users` row and put its id in a session via a small test helper, since real Google sign-in is not available. AUTH-11 adds a shared helper later.
- Manual: sign in with a test Google account, try a wrong roll number, then a real fake one from the roster.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Tests cover: success, unknown roll number, already linked to someone else, already linked to self, not signed in.
- [ ] Loading, error, and success states on the page.
- [ ] The unknown and the already linked cases return the same status and message.

#### Out of scope
- The `requireStudent` guard: AUTH-07.
- Unlinking by the instructor: AUTH-08.
- Student home page, nav and full route guards: AUTH-10.

### AUTH-07: requireStudent middleware

- Parent: Student accounts and roles
- Labels: `backend`, `easy`
- Size: S (1 point)
- Blocked by: AUTH-06

#### Summary
Instructor routes are protected by `requireAdmin`. This issue adds the matching guard for student routes, `requireStudent`. It lets a request through only when a student is signed in and linked to a student record, and hands the route the student's id so routes never need a roll number from the request.

#### Background
Middleware is a function that runs before a route handler and either calls `next()` to continue or sends a response to stop. Look at `requireAdmin` in `backend/src/middleware/auth.ts`: it answers 401 with `createReply(res, 401, { error: 'Not authenticated' })`.

A student needs three things: signed in, role `student`, and a `student_id` on their user row. The first two are in `req.user`. The third lives in the `users` table. Read it from the database on each request, not from the session. AUTH-08 lets the instructor unlink an account, and a cached value in the session would let that student keep acting as the old student until the session expires.

Routes get the database from `req.app.locals.db`. The type of `req.user` is declared in `backend/src/types/express.d.ts` and `AuthUser` in `shared/src/types/auth.ts`.

#### What to build
1. Add `student_id?: number` to `AuthUser`, or a separate type, so `req.user.student_id` is typed (Suggested: optional, since only `requireStudent` fills it).
2. Add an async `requireStudent` to `backend/src/middleware/auth.ts`:
   - `role === null`: 401 `Not authenticated`.
   - `role` is not `student` (an admin session): Suggested 403 `Students only`.
   - Student with no linked roll number, or whose user row no longer exists: 403 with a stable message. Suggested: `Link your roll number first`. Export the string as a constant from `shared` so the frontend can compare against it and redirect to onboarding.
   - Otherwise set `req.user.student_id` and call `next()`.
3. Do not apply it to any route yet. AUTH-12 to AUTH-16 do that.

#### Edge cases and things to watch
- Express 5 passes errors from async middleware to the error handler, so you do not need `try/catch` for database errors, but never let a failure fall through to `next()`.
- Admins have no `user_id`, so look up the user only for students.
- Do not trust any `student_id` or `roll_number` the client sends. The route must use `req.user.student_id` only.

#### How to test
- `npm run typecheck`, `npm test`.
- Extend `tests/backend/middleware.test.ts`, following its fake request and response helpers. Because `requireStudent` reads the database, create an in-memory database with `createDb(':memory:')` and pass it as `req.app.locals.db` in the fake request. Insert a student and a user row as needed.
- Cases: no session (401), admin session (403), student with no roll number (403), student with a roll number (calls `next`, sets `req.user.student_id`). Add one for a student whose link was removed after sign-in.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Unit tests cover: no session, admin session, student without roll number, student with roll number.
- [ ] A link cleared in the database takes effect on the next request.

#### Out of scope
- Using the guard on attendance and exams: AUTH-12 and AUTH-13.
- The "my data" endpoints: AUTH-14, AUTH-15, AUTH-16.
- The frontend redirect to onboarding: AUTH-10.

### AUTH-08: Instructor can unlink a student account

- Parent: Student accounts and roles
- Labels: `backend`, `frontend`, `medium`
- Size: M (2 points)
- Blocked by: AUTH-06

#### Summary
Students will sometimes type the wrong roll number during onboarding, and they cannot change it themselves. This issue gives the instructor an "Unlink" button on the Students page. Unlinking frees the student record so the person can choose again on their next visit.

#### Background
A link is the `student_id` value on a row in `users` (AUTH-03, AUTH-06). Unlinking sets it back to `null`. The user row, the student row and any attendance already marked stay as they are. Only the connection is removed.

Instructor routes use `requireAdmin` and the failure envelope from `createReply`. Copy the structure of `backend/src/routes/students/remove.ts` (`toId`, 404 handling) and register the new route in `backend/src/app.ts`.

On the frontend, `frontend/src/pages/StudentsPage.tsx` already has an in-page confirmation: a `<dialog>` opened with `showModal()` for deleting a student. Copy that pattern. A native `confirm()` popup is not allowed here, the issue asks for an in-page confirmation.

`GET /api/students` returns plain `Student` rows (`shared/src/types/student.ts`), with no account information yet.

#### What to build
Backend
1. `DELETE /api/students/:id/account-link`, `requireAdmin`. Set `student_id = null` on the user linked to that student.
2. Responses: 200 `{ ok: true }` on success. Unknown student: 404 `Student not found`. Student exists but no account is linked: Suggested 404 `No account is linked to this student`.
3. Extend `GET /api/students` so each row includes the linked email. Suggested: a new type `StudentListItem` (`Student` plus `account_email: string | null`) in `shared/src/types/student.ts`, filled by one extra query on `users` for the listed student ids. Other student routes keep returning `Student`.

Frontend
4. Add the API call to `frontend/src/api.ts`.
5. In the roster table, show the linked email, or a dash when none, and an "Unlink" button only for linked students.
6. Clicking "Unlink" opens a dialog that names the student and email and explains the student will have to enter a roll number again. On confirm, call the API, close the dialog and reload the list. Show errors inside the dialog.

#### Edge cases and things to watch
- The student's current session stays valid, but the next student route they call must fail with the "not linked" response from AUTH-07. This only works if AUTH-07 reads the link from the database each time.
- Do not delete the user or the student. Check that attendance and exam submissions are unchanged after unlinking.
- Non-numeric `:id` should give 404 through `toId`, not a crash.
- Existing tests that compare student list rows exactly may need `account_email` added.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`.
- Tests in `tests/backend/routes/students.test.ts`: admin unlinks (user row remains, `student_id` null), anonymous gets 401, a signed-in student gets 401 (no admin role), unknown student 404, not linked 404, and the list shows `account_email`.
- Manual: link a test account, open Students as the instructor, see the email, click Unlink and confirm, then reload as the student and confirm onboarding appears again once AUTH-10 is merged.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Tests cover admin and non-admin calls.
- [ ] Screenshot in the PR.
- [ ] Attendance and submissions of the student are untouched by unlinking.

#### Out of scope
- Letting students change their own roll number: not planned, instructor only.
- Deleting student records: already exists, not changed here.
- The `requireStudent` guard and onboarding redirect: AUTH-07 and AUTH-10.

### AUTH-09: Sign out for students

- Parent: Student accounts and roles
- Labels: `backend`, `frontend`, `easy`
- Size: S (1 point)
- Blocked by: AUTH-04

#### Summary
A student who signs in must be able to sign out, especially on shared lab computers. This issue makes sure logout fully ends the session for both roles, including removing the session cookie, and gives students a visible "Sign out" action.

#### Background
`POST /api/logout` in `backend/src/routes/auth/logout.ts` calls `req.session.destroy`, which deletes the session row from the `auth_sessions` table. It does not tell the browser to drop the cookie, so the browser keeps sending a cookie that points at nothing. That is harmless but untidy, and the issue asks for the cookie to be cleared.

The session cookie uses the default name `connect.sid` because `backend/src/app.ts` does not set `name`. The cookie options there are `httpOnly`, `sameSite: 'lax'` and `secure` in production. To clear a cookie, `res.clearCookie` should use the same path and options.

The route does not care about roles, so it already destroys a student session. Prove it with a test.

Today the only sign out button is in `frontend/src/components/Nav.tsx`, which is the instructor nav. The student nav is built in AUTH-10, and until then a signed-in student lands on the login page (AUTH-04).

#### What to build
Backend
1. In `logout.ts`, after a successful destroy, call `res.clearCookie('connect.sid', ...)` with the same options as the session cookie. Suggested: define those options once and share them between `app.ts` and `logout.ts` so they cannot drift apart.
2. Keep the response `{ ok: true }`, and keep succeeding when nobody is signed in.

Frontend
3. Add a "Sign out" action students can reach. Suggested: in `LoginPage.tsx`, call `api.me()` on load, and if the role is `student`, show "You are signed in" with a Sign out button instead of the forms. After `api.logout()`, reload `/login`. AUTH-10 replaces this with the real student nav, so keep it small.

#### Edge cases and things to watch
- If `destroy` fails, the route returns 500 `Logout failed`. Do not clear the cookie in that case.
- Clearing the cookie with different options may silently do nothing in some browsers. Check the `Set-Cookie` header in the test.
- Logging out in one tab does not update other open tabs. That is acceptable.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`.
- In `tests/backend/routes/auth.test.ts`: for an admin session and for a student session (insert a user row and set the session fields with a small test helper), after `POST /api/logout`, `GET /api/me` returns `{ role: null, user_id: null }`, and the response sets `connect.sid` with an expiry in the past.
- Manual: sign in with a test Google account, press Sign out, check the cookie is gone in the browser dev tools (Application tab), and press Back to confirm you are not signed in.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Test that `/api/me` returns no role after logout.
- [ ] The logout response clears the session cookie for both roles.
- [ ] A signed-in student can find and use a Sign out action.

#### Out of scope
- The full student nav and route guards: AUTH-10.
- Signing out all devices or expiring sessions early.

### AUTH-10: Role-based route guards and student home

- Parent: Student accounts and roles
- Labels: `frontend`, `medium`
- Size: M (2 points)
- Blocked by: AUTH-06, AUTH-09

#### Summary
Make the frontend aware of the two roles. A small guard component decides who may open each page and sends everyone else to the right place. Students get their own nav bar and a simple home page that shows who they are. Later issues (AUTH-12 to AUTH-16) add their pages and nav links on top of this.

#### Background
Today `frontend/src/App.tsx` calls `api.me()` once, keeps a single `isAdmin` boolean in state, and wraps instructor pages in `ProtectedRoute`. That component only knows two outcomes: show the page, or go to `/login`. `frontend/src/components/Nav.tsx` only has instructor links and a "Logout" button.

After AUTH-01, `GET /api/me` returns a role (`admin`, `student` or null). After AUTH-06 it also returns the linked roll number, name and section, and a student who has not linked yet has none of those. Check the merged code of AUTH-01 and AUTH-06 for the exact field names and the onboarding route path. Do not guess them.

A route guard is a component that wraps a page, checks who is signed in, and either renders the page or redirects with `<Navigate>`. Doing this in one place avoids repeating the same checks in every page.

#### What to build
1. Replace `ProtectedRoute` in `App.tsx` with a guard that takes the allowed roles, for example `<RequireRole roles={['admin']}>`. Keep the "Loading..." state while `/api/me` is in flight, and treat a failed `/api/me` as signed out.
2. Redirect rules (the guard decides, pages do not):
   - Not signed in: go to `/login`. Suggested: remember the page they wanted so AUTH-12 and AUTH-13 can send them back after sign-in.
   - Student with no linked roll number: go to the onboarding page from AUTH-06.
   - Student on an instructor page: go to the student home.
   - Instructor on a student page or onboarding: go to `/dashboard`.
3. Apply the guard to every route that needs a role: all instructor routes with `roles={['admin']}`, and the new student home with `roles={['student']}`. The `*` fallback should redirect by role (instructor to `/dashboard`, student to home, signed out to `/login`).
4. Leave `/login`, `/attendance` and `/exam/:token` open for now. The backend still accepts anonymous requests for the last two until AUTH-12 and AUTH-13, so guarding them here would break attendance and exams. Those issues add the guard.
5. Nav: make `Nav.tsx` show different links per role. Instructor links stay exactly as they are, including the "Logout" button (the existing `tests/e2e/auth.spec.ts` clicks it). Student nav shows "Home" and "Sign out". Reuse the sign-out action added in AUTH-09. Suggested: keep the student links in a small array of `{ to, label }` so later issues add one line.
6. Student home page `frontend/src/pages/StudentHomePage.tsx` (to be created, route Suggested: `/home`). Show name, roll number and section from `/api/me`, with loading and error states.
7. After an instructor logs in on `LoginPage`, the app must know the new role without a page reload. `onLogin` currently only does `setIsAdmin(true)`. Update it to match your new state.

#### Edge cases and things to watch
- The guard is a convenience, not security. The backend still enforces access (`requireAdmin`, `requireStudent`). Do not remove any backend check.
- Avoid a redirect loop: a signed-in student with no link must be able to open onboarding, and a linked student must be able to open home.
- If you store the "return to" path, accept only paths that start with `/` and not `//`, so a crafted link cannot send users to another site.
- Do not flash the wrong page while `/api/me` is loading.

#### How to test
- `npm run typecheck`
- `npm test`
- `npm run test:e2e` (the existing `auth.spec.ts` checks the login redirect and the "Logout" button, and must still pass)
- Manual: run `npm run dev`. Signed out, open `/students` and expect `/login`. Sign in as the instructor and open the student home path: expect `/dashboard`. Sign in with Google (use your own OAuth client from the AUTH-02 guide) as a linked student, open `/students` and `/dashboard`: expect the student home. Use a second Google account that is not linked: expect onboarding.
- The frontend has no unit test setup. If AUTH-11 is already merged, you may add a short Playwright case in `tests/e2e/`.

Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] A student cannot open instructor pages, and an instructor is not sent to student onboarding.
- [ ] Screenshots of the nav for both roles.
- [ ] Instructor nav and the "Logout" button behave exactly as before.

#### Out of scope
- Making `/attendance` and `/exam/:token` require sign-in: AUTH-12 and AUTH-13.
- The "My attendance", "My exams" and "My marks" pages and links: AUTH-14, AUTH-15, AUTH-16.
- The onboarding page itself: AUTH-06.

### AUTH-11: Test-only sign-in for end-to-end tests

- Parent: Student accounts and roles
- Labels: `backend`, `test`, `medium`
- Size: M (2 points)
- Blocked by: AUTH-06

#### Summary
Add a backdoor sign-in that only exists when the server runs with `NODE_ENV=test`. Playwright tests use it to become a linked student without Google. In every other environment the route must not exist.

#### Background
Playwright tests in `tests/e2e/` cannot complete a real Google sign-in. Today `tests/e2e/global-setup.ts` logs the instructor in once through `POST /api/login` and saves the cookie in `AUTH_FILE`. Students need something similar, but a route that creates a student session without a password is dangerous if it ever runs in production. The safe approach is to not register the route at all unless `NODE_ENV === 'test'`, so in production it behaves like any unknown path.

Facts you can rely on:
- `tests/e2e/playwright.config.ts` already starts the backend with `NODE_ENV: 'test'`.
- `tests/backend/setup.ts` sets `process.env.NODE_ENV = 'test'` for every Vitest file.
- The VPS runs with `NODE_ENV: 'production'` in `ecosystem.config.js`.
- `backend/src/app.ts` ends its `/api` routes with a 404 handler, so an unregistered path already returns 404 with the usual error envelope.

The `users` table comes from AUTH-03 and the session fields (`role`, `user_id`) from AUTH-01 and AUTH-04. Copy how the Google callback in AUTH-04 starts a student session. If AUTH-04 extracted a helper for that, call it. Do not write a second copy.

#### What to build
1. Backend: create `backend/src/routes/test/login-as-student.ts` (to be created, new folder) with `POST /api/test/login-as-student`, body `{ roll_number }`.
2. Look up the student by `roll_number`. If missing, return 404 with `Student not found`.
3. Find or create the fake user so repeated calls reuse the same row. Suggested values: `google_sub` of `test-<roll_number>`, `email` of `student-<roll_number>@example.com`, `name` copied from the student, `role: 'student'`, `student_id` set. If a user is already linked to that student, reuse it.
4. Regenerate the session, set `role` and `user_id`, save, and reply `200` with `{ ok: true }` (same style as `routes/auth/login.ts`).
5. Register it in `app.ts` only inside `if (process.env.NODE_ENV === 'test')`, before the `/api` 404 handler. Check the value once at startup, not on every request.
6. Suggested: if `roll_number` is omitted, create or reuse an unlinked student user instead. AUTH-17 needs this to test the onboarding redirect. Mention it in the PR description.
7. Helper in `tests/e2e/helpers.ts`, Suggested name `studentPage(browser, baseURL, roll_number)`. It opens a new browser context with empty storage (like `publicPage`), calls `context.request.post('/api/test/login-as-student', ...)`, and returns a page that is now signed in. Also add a variant that returns an `APIRequestContext`, for API-only setup.
8. Backend tests, Suggested file `tests/backend/routes/test-login.test.ts`.

#### Edge cases and things to watch
- Never sign in as the admin through this route. It must only create `student` sessions.
- Do not put `NODE_ENV=test` in `backend/.env.example`, a workflow or `ecosystem.config.js`.
- In e2e the default context holds the instructor cookie. If you call the route with the default `request` fixture, it replaces that cookie. Always use a separate context for the student.
- Add the users table to the list of tables cleared in `tests/backend/helpers.ts` (`useTestApp`) if it is not there yet, otherwise users leak between tests.

#### How to test
- `npm test`, plus `npm run typecheck` and `npm run test:e2e`.
- Backend tests: success (session works, `/api/me` shows a linked student), unknown roll number returns 404, and a second call does not create a second user.
- Environment tests: set `process.env.NODE_ENV` to `production`, then `development`, create a fresh app with `createDb(':memory:')` and `createApp`, and expect 404. Restore the variable in `finally`. In production `createApp` needs `SESSION_SECRET` of at least 16 characters, and after AUTH-04 the Google variables too, so set them in the test and restore them afterwards.
- Manual: `curl -i -X POST localhost:4000/api/test/login-as-student -H 'Content-Type: application/json' -d '{"roll_number":"1"}'` with `NODE_ENV=development` should return 404.

Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] A backend test asserts the route returns 404 when `NODE_ENV` is `production` and when it is `development`.
- [ ] The PR description explains why this cannot leak into production.
- [ ] The e2e helper returns a page or request context that is signed in as the given student.

#### Out of scope
- Rewriting existing e2e specs to use the helper: AUTH-12, AUTH-13 and AUTH-17.
- Any real Google flow changes: AUTH-04.

### AUTH-12: Attendance marking requires sign-in

- Parent: Student accounts and roles
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: AUTH-07, AUTH-10, AUTH-11

#### Summary
Students must be signed in to mark attendance, and the server takes the student from the session instead of a typed roll number. This closes the hole where anyone who knows a roll number can mark attendance for that student.

#### Background
`backend/src/routes/attendance/mark.ts` is a public route. It validates `roll_number` from the body with Joi, loads the student, and inserts an `attendance` row with `.orIgnore()`, so marking twice is harmless (the table has a unique key on `session_id` and `student_id`). `frontend/src/pages/AttendancePage.tsx` shows a roll number input and a "Mark Present" button.

After AUTH-07, `requireStudent` returns 401 when not signed in and 403 when signed in but not linked, and sets `req.user.student_id`. After AUTH-10, a route guard exists in `App.tsx`. After AUTH-11, tests can sign in as a student with `POST /api/test/login-as-student`.

Keep `GET /api/attendance/status` public. It only returns counts.

#### What to build
Backend
1. In `mark.ts`, add `requireStudent` after `attendanceLimiter`. Delete `bodySchema` and the `Joi` import. Update the "Public:" comment.
2. Load the student with `findOneBy({ id: req.user.student_id })`. If the row is gone, return 404 `Student not found`.
3. Keep the existing checks: no active session (409), section does not match (409), duplicate marking harmless. Suggested: reword the section message to `You are not in the section currently running`, and update tests to match.
4. Keep the response shape `{ ok: true, roll_number }`.

Shared
5. Remove `roll_number` from `MarkAttendanceInput` in `shared/src/types/attendance.ts`. Nothing imports that type today, so Suggested: delete the interface.

Frontend
6. `api.markAttendance` takes no argument and sends no body.
7. In `AttendancePage.tsx`, remove the roll number input and state. Load `api.me()`, show the student's name, and keep one "Mark present" button. Keep the 5 second status polling.
8. Use the AUTH-10 guard for `/attendance` with `roles={['student']}`. If not signed in, go to login and return to `/attendance` afterwards. Coordinate with the AUTH-13 owner so only one of you builds the "return after sign-in" mechanism.

Tests
9. Update `tests/backend/routes/attendance.test.ts`, `tests/backend/app.test.ts` (the "409 no active session" case at line 159 now gets 401), `tests/e2e/sessions-attendance.spec.ts`, `tests/e2e/dashboard.spec.ts` and the `markAttendance` helper in `tests/e2e/helpers.ts`. The dashboard spec calls that helper too.

#### Edge cases and things to watch
- Ignore any `roll_number` in the body. A student who sends someone else's roll number must only mark themselves. Test it.
- An instructor session gets 403 (not a student). The page must show a readable message.
- Two students on the same campus network share an IP, so keep the existing 200 per minute limiter as it is.
- A student whose section differs from the session must not be marked.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`.
- Backend cases: no session cookie gives 401, admin gives 403, unlinked student gives 403, linked student marks present, wrong section gives 409, repeat call is harmless, body roll number is ignored.
- E2E: sign in with the AUTH-11 helper, open `/attendance`, click "Mark present", see the success message. Keep a case for the wrong section. The old "unknown roll number" case is no longer reachable, so remove it. Replace the anonymous "nothing is running" case with a signed-in student.
- Manual: `curl -i -X POST localhost:4000/api/attendance/mark` should return 401.

Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] An anonymous request gets 401.
- [ ] A student cannot mark attendance for another student by any means.
- [ ] All existing tests pass after the update.
- [ ] No test or helper sends `roll_number` to `/api/attendance/mark` any more.

#### Out of scope
- Showing a student their own attendance: AUTH-14.
- Instructor overrides: ATT-02.
- Moving to section records and enrollments: TERM-06.

### AUTH-13: Exams require sign-in

- Parent: Student accounts and roles
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: AUTH-07, AUTH-10, AUTH-11

#### Summary
Students must be signed in to start and submit an exam. The server uses the signed-in student instead of a roll number typed into the page. This stops one student from taking an exam as another.

#### Background
`backend/src/routes/exams/start.ts` and `submit.ts` both read `roll_number` from the body and look the student up. `submit.ts` also defines two rate limiters. `submitLimiter` is per IP. `submitPerRollLimiter` is keyed by `req.body.roll_number`, and falls back to the IP when there is none. Both limiter instances are shared by start and submit. The timer helpers (`notOpenYet`, `remainingSeconds`, `SUBMIT_GRACE_SECONDS`) live in `backend/src/util/exam-timer.ts`.

`frontend/src/pages/ExamPage.tsx` has a roll number step, then the questions. Answers are cached in `localStorage` under a key built from the exam token and roll number, so a refresh does not lose them.

After AUTH-07, `requireStudent` sets `req.user.student_id`. After AUTH-10 there is a route guard. After AUTH-11 there is a test sign-in route.

#### What to build
Backend
1. In both routes, put `requireStudent` after `submitLimiter` and before the per-student limiter. Use `req.user.student_id` everywhere `student.id` came from the body. Remove the roll number Joi checks and the `Roll number not found` response. In `start.ts` remove `bodySchema` and the Joi import. In `submit.ts` keep the `answers` validation.
2. Keep the timer logic and responses unchanged (404 exam, 409 already submitted, 403 not started, 403 ended or time is up).
3. Important: `submitPerRollLimiter` reads `req.body.roll_number`. With no roll number every student would fall back to the IP and share one bucket of 5 per minute. Change its key to `student:${req.user.student_id}`. Keep the limit. Suggested: rename it to `submitPerStudentLimiter` and fix the comment about enumeration.

Shared
4. Remove `roll_number` from `SubmitExamInput`. `StartExamInput` would be empty and is unused, so Suggested: delete it.

Frontend
5. `api.startExam(token)` and `api.submitExam(token, answers)` send no roll number.
6. In `ExamPage.tsx`, remove the roll input. Before the exam starts, show "Signed in as <name>" from `api.me()` and a Start button. Build the `localStorage` key from the roll number in `/api/me`, so two students on one device do not share cached answers.
7. Guard `/exam/:token` with `roles={['student']}`. If not signed in, go to login and return to the same exam link. Agree with the AUTH-12 owner on one shared "return after sign-in" mechanism. Accept only paths starting with `/` and not `//`.

Tests
8. Update `tests/backend/routes/exams.test.ts`. Its `submit` helper and `nextRoll` workaround were built around the per-roll limiter, so sign in as a student per test instead. Update `tests/e2e/exams.spec.ts` and the `submitExam` helper in `tests/e2e/helpers.ts` (`tests/e2e/dashboard.spec.ts` uses it).

#### Edge cases and things to watch
- A `roll_number` in the body must be ignored. Test that a student cannot submit for someone else by sending it.
- The "already submitted" check must use the session student, otherwise a second tab still double submits.
- Student with no link gets 403, instructor gets 403, anonymous gets 401.
- Keep the one-time-submit race handling (`SQLITE_CONSTRAINT_UNIQUE` returns 409).

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`.
- Backend: add cases for 401, 403 (admin, unlinked), body roll number ignored, and a throttle test for one student that does not affect a second student.
- E2E: sign in with the AUTH-11 helper, open `/exam/<token>`, check the name is shown, take the exam. Remove the "unknown roll number" case. Add one that an anonymous visit lands on login.
- Manual: `curl -i -X POST localhost:4000/api/exams/<token>/submit -H 'Content-Type: application/json' -d '{"answers":[0]}'` should return 401.

Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] A student cannot start or submit for someone else.
- [ ] All existing tests pass after the update.
- [ ] The per-student limiter is keyed by student, not by IP.

#### Out of scope
- Showing past results: AUTH-15.
- Shuffling questions per student: EXAM-07.
- Changes to exam creation, editing or the public `GET /api/exams/:token`.

### AUTH-14: My attendance

- Parent: Student accounts and roles
- Labels: `backend`, `frontend`, `medium`
- Size: M (2 points)
- Blocked by: AUTH-07, AUTH-10, ATT-01

#### Summary
A signed-in student can see their own attendance for every finished session of their section, with their overall percentage. Students below 70% see it highlighted.

#### Background
Attendance is stored in the `attendance` table: one row per student per session, and a student with no row is absent. Sessions are in `sessions` with a `section`, a `status` (`active` or `closed`) and an `expires_at`. Sessions past `expires_at` are only closed lazily, so call `closeExpiredSessions(db)` from `backend/src/util/active-session.ts` first, like `routes/sessions/get.ts` does. That file also shows how to left join attendance for one session. Timestamps are UTC text like `2026-01-15 09:30:00`.

ATT-01 adds a percentage helper and `LOW_ATTENDANCE_THRESHOLD = 70` in `shared/src/util/`. Use them. Check the merged code for names and what the helper returns for zero sessions. `routes/dashboard/get.ts` computes its own percentage today. Leave it alone.

#### What to build
Backend
1. Add `GET /api/me/attendance` (Suggested file: `backend/src/routes/me/attendance.ts`, registered in `app.ts` before the `/api` 404 handler). Protect it with `requireStudent`. Use `req.user.student_id` only. There is no id in the URL.
2. Load the student's section. Return every closed session of that section, newest first, each marked present or absent. Active sessions are excluded and not counted.
3. Suggested response, add the type to `shared/src/types/attendance.ts`:
   `{ percentage, held, attended, sessions: [{ session_id, name, started_at, status: 'present' | 'absent' }] }`
   `percentage` comes from the ATT-01 helper.

Frontend
4. Add `frontend/src/pages/MyAttendancePage.tsx` (to be created), a route guarded for `student`, and a "My attendance" link in the student nav from AUTH-10.
5. Show the percentage at the top, then a table of date, session name and status. Format dates with `parseUtc` from `components/SessionStats.tsx`. Suggested: show "Untitled session" when the name is null.
6. Highlight the percentage when it is below `LOW_ATTENDANCE_THRESHOLD`. Do not use colour alone: add text such as "Below 70%".
7. Empty state when there are no closed sessions yet, and loading and error states. Do not show a percentage when `held` is 0.

#### Edge cases and things to watch
- Never trust an id from the client. The student comes from the session.
- Do not include other students' data, roll numbers or counts of who else attended.
- A session that expired by time must count as closed, so run `closeExpiredSessions` first.
- Attendance rows from another section's sessions (for example after a section change) must not appear.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`.
- Add `tests/backend/routes/me-attendance.test.ts`. Cases: 401 anonymous, 403 admin or unlinked, two students with different attendance each see only their own, another section's session is excluded, an active session is excluded, an expired session counts, zero sessions.
- Manual: sign in as a linked student, close a session as the instructor, open "My attendance".

Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] A student can only see their own records. Test this.
- [ ] Empty state when there are no sessions yet.
- [ ] The percentage is highlighted below 70% and uses the ATT-01 constant.

#### Out of scope
- The instructor view of one student: ATT-03.
- Low attendance alerts on the dashboard: ATT-04.
- Filtering by semester: TERM-06 and later.

### AUTH-15: My exam results

- Parent: Student accounts and roles
- Labels: `backend`, `frontend`, `medium`
- Size: M (2 points)
- Blocked by: AUTH-07, AUTH-10

#### Summary
A signed-in student can open "My exams" and see the score for every exam they submitted. The page never shows answer keys.

#### Background
Submissions are rows in `exam_submissions` (`exam_id`, `student_id`, `answers`, `score`, `submitted_at`), and exams are in `exams`. An exam stores its questions as JSON text, and every question there includes the correct `answer` index. The maximum score is not stored. Compute it by summing `marks` over the parsed questions, like `routes/dashboard/get.ts` does.

`submitted_at` is UTC text from `CURRENT_TIMESTAMP`, like `2026-01-15 09:30:00`, with no `T` or `Z`. Parse it with `parseUtc` from `frontend/src/components/SessionStats.tsx`. The existing `fmtDateTime` in `ExamsPage.tsx` expects ISO strings and would read this as local time.

#### What to build
Backend
1. Add `GET /api/me/exams` (Suggested file: `backend/src/routes/me/exams.ts`, registered in `app.ts` before the `/api` 404 handler) protected by `requireStudent`. Use `req.user.student_id` only.
2. Return one item per submission, newest first. Suggested shape, type in `shared/src/types/exam.ts`:
   `{ exam_id, title, score, max_score, submitted_at }`
3. Build each item from named fields. Do not spread the exam row or the submission row, because `questions` holds the answer key and `answers` holds the student's picks.

Frontend
4. Add `MyExamsPage.tsx` (to be created), a guarded student route, and a "My exams" link in the student nav.
5. Show title, `score / max_score` and submission time per exam. Loading, error and empty states ("You have not submitted any exams yet", Suggested).

#### Edge cases and things to watch
- The biggest risk is leaking `answer`. Parse the questions only to add up marks.
- `score` is a `real` column, so it may be a decimal. Do not round it silently.
- Exams the student did not submit are not listed, even if they are open.
- If an exam is deleted later, its submissions would be orphaned. Join only existing exams.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`.
- Add `tests/backend/routes/me-exams.test.ts`. Cases: 401 anonymous, 403 admin or unlinked, two students each see only their own submissions, `max_score` is the sum of marks, order is newest first.
- The leak test: collect every key in the JSON response recursively and assert none is `answer` or `answers`.
- Manual: submit an exam as a student, open "My exams", and check the network response in the browser dev tools for any answer data.

Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Test that no `answer` field appears anywhere in the response.
- [ ] Empty, loading, and error states.
- [ ] A student only sees their own submissions. Test this.

#### Out of scope
- Showing which questions were right or wrong.
- Item analysis for instructors: EXAM-09.

### AUTH-16: My checkpoint marks

- Parent: Student accounts and roles
- Labels: `backend`, `frontend`, `medium`
- Size: M (2 points)
- Blocked by: AUTH-07, AUTH-10, CP-07

#### Summary
A signed-in student can see their project checkpoint marks: the mark for each rubric item, the total, and the instructor's comment. This only works once the instructor can enter marks and comments.

#### Background
The checkpoint tables do not exist yet. CP-01 creates `checkpoints`, `rubric_items`, `checkpoint_marks` and `checkpoint_comments`, with a shared helper for a checkpoint's maximum total. CP-05 adds marks entry and CP-07 adds comments. Read the merged code of those issues for entity and helper names before you start.

A rubric is a list of items for a checkpoint, each with a name and maximum marks. An empty mark cell means "not graded", which is different from zero. Marks may be half marks.

The page follows the same pattern as AUTH-14 and AUTH-15: a `requireStudent` route under `/api/me/` that uses `req.user.student_id` and nothing else.

#### What to build
Backend
1. Add `GET /api/me/marks` (Suggested file: `backend/src/routes/me/marks.ts`, registered in `app.ts` before the `/api` 404 handler), protected by `requireStudent`.
2. Return one entry per checkpoint, in checkpoint `position` order, with items in item `position` order. Suggested shape, type in `shared/src/types/checkpoint.ts`:
   `{ checkpoint_id, name, max_total, total, graded, comment, items: [{ name, max_marks, marks }] }`
   `marks` is a number or null when not graded. `total` adds up the non-null marks. `graded` is false when every item is null. `comment` is a string or null.
3. Suggested: use the active semester's checkpoints. Write this choice in the PR description.

Frontend
4. Add `MyMarksPage.tsx` (to be created), a guarded student route, and a "My marks" link in the student nav.
5. One card per checkpoint with the rubric breakdown (item, marks, max), the total over the maximum, and the comment if there is one. When `graded` is false, show "Not graded yet" in place of the marks.
6. Loading, error and empty states. Suggested empty text: "No checkpoints yet".

#### Edge cases and things to watch
- Only read marks and comments where `student_id` equals the session student. Never accept a student id from the URL or query.
- Partly graded checkpoint: show a dash for ungraded items and add up only the graded ones.
- A comment with no marks yet is still shown.
- Do not include other students' marks, class averages or ranks.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`.
- Add `tests/backend/routes/me-marks.test.ts`. Cases: 401 anonymous, 403 admin or unlinked, two students with different marks each see only their own, a checkpoint with no marks has `graded: false`, half marks add up, the comment is returned.
- Manual: as the instructor enter marks and a comment in the grid, then sign in as that student and open "My marks".

Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] A student can only see their own marks. Test this.
- [ ] Screenshot in the PR.
- [ ] Checkpoints with no marks show "Not graded yet".

#### Out of scope
- Entering marks or comments: CP-05 and CP-07.
- Exporting marks: CP-09.
- Gradebook views for instructors: REP-05.

### AUTH-17: End-to-end test for the student flow

- Parent: Student accounts and roles
- Labels: `test`, `medium`
- Size: M (2 points)
- Blocked by: AUTH-12, AUTH-14

#### Summary
Add an end-to-end test for the new student flow. It proves that sign-in, attendance marking and "My attendance" work together in a real browser, and that a student who has not linked a roll number cannot get past onboarding.

#### Background
Playwright specs live in `tests/e2e/` and run with `npm run test:e2e`. The run uses its own ports and a throwaway database (see `tests/e2e/playwright.config.ts`), one worker, and the instructor cookie from `global-setup.ts` is the default for every test. That means each spec must pick roll numbers and a section nobody else uses. Taken so far: sections A1 (rolls 11xx), B1 and B2 (20xx), C1 (30xx) and C2 (40xx). Suggested here: section A2 and rolls `5001` and `5002`.

Existing helpers in `tests/e2e/helpers.ts` that you can reuse: `seedStudent`, `startSession`, `closeActiveSessions`. AUTH-11 adds the student sign-in helper. My attendance only lists closed sessions, so the test has to close the session before checking the page.

#### What to build
1. Create `tests/e2e/student.spec.ts` (to be created).
2. Setup in `beforeEach`: `closeActiveSessions`, seed two students in A2, start an A2 session as the instructor.
3. Case 1, happy path:
   - Sign in as student `5001` with the AUTH-11 helper, in a fresh browser context.
   - Open `/attendance`, check the student's name is shown, click "Mark present", check the success message.
   - As the instructor, close the session (`request.patch('/api/sessions/<id>/close')`).
   - Open My attendance from the nav link, check the session row says present and the percentage is 100%.
4. Case 2, not linked: sign in with the AUTH-11 route in its unlinked mode (Suggested: call it with no `roll_number`; if AUTH-11 did not add that, add it there or in this PR and say so). Open `/attendance` and expect a redirect to the onboarding page from AUTH-06. Also check an instructor page such as `/students` does not open.
5. Optional, Suggested: a third case where student `5002` never marks attendance and sees 0% and "absent".

#### Edge cases and things to watch
- Always close extra browser contexts at the end of the test, like the existing specs do with `student.context().close()`.
- Do not sign in as the student with the default `request` fixture. That would replace the instructor cookie for the rest of the test.
- Avoid `waitForTimeout`. Wait for visible text or URL changes.
- The attendance page polls every 5 seconds. Do not depend on the poll to update. Reload or navigate instead.

#### How to test
- `npm run test:e2e` must pass from a clean checkout. Run it twice in a row to confirm it does not depend on leftover data.
- Run only this spec while writing it: `npm run test:e2e -- student.spec.ts`.
- `npm run typecheck`

Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Passes with `npm run test:e2e`.
- [ ] Both cases from the task list exist and use only fake data.

#### Out of scope
- Tests for exams as a signed-in student: EXAM-10.
- Tests for assignments: ASG-12.
- Adding new application features to make the test pass. If something is missing, comment on the owning issue.

---

## EPIC: Semesters, sections, and enrollment

This epic keeps data from different semesters apart. Sections become records the instructor can edit, and a student is enrolled in one section for one semester. Later it adds courses and per-course instructor access, so one server can run more than one course safely.

The instructor benefits most: a new semester starts clean, old semesters stay readable, and class lists can be imported in one step. Students benefit later, because their attendance, exams, and marks are tied to the right semester. Many other epics (checkpoints, assignments, reports) depend on these tables, so the foundation issues are marked critical.

- TERM-01: Semesters table
- TERM-02: Manage semesters
- TERM-03: Sections table
- TERM-07: Exams belong to a semester
- TERM-04: Enrollments table
- TERM-05: Students are managed through enrollments
- TERM-06: Sessions belong to a semester and section
- TERM-08: Dashboard scoped to a semester
- TERM-10: Manage sections
- TERM-12: Bulk import into a semester
- TERM-09: Semester switcher
- TERM-11: Remove the legacy section columns
- TERM-13: Archived semesters are read-only
- TERM-14: Courses
- TERM-15: Instructor accounts in the database
- TERM-16: Instructors only see their own courses

Read docs/github-issues.md before you pick an issue. It explains how to claim an issue, the branch and pull request workflow, the definition of done, and the database migration rules that apply to most issues in this epic.

### TERM-01: Semesters table

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `medium`, `critical`
- Size: M (2 points)
- Blocked by: none

#### Summary

Add a `semesters` table so the portal knows which term (Fall or Spring, plus a year) the data belongs to. Only one semester is "active" at a time, and the migration creates one active semester so all existing students, sessions and exams have a home. Nothing uses the table yet, so this is safe to merge on its own. Almost every other TERM, CP and ASG issue depends on it.

#### Background

A migration is a small file with an `up()` method (apply the change) and a `down()` method (undo it). TypeORM runs every migration that has not run yet when the backend starts (`createDb()` in `backend/src/db.ts`), and in tests it runs them all on an empty in-memory database. Read two existing ones first: `backend/src/migrations/1796860800000-AddExamStory.ts` (small) and `1796601600000-AddAuthSessions.ts` (creates a table).

Entities live in `backend/src/schemas/` and are registered in `backend/src/schemas/index.ts` (both the `export` list and the `entities` array). Copy the style of `backend/src/schemas/students.ts`: spell out every column type (esbuild does not emit the metadata TypeORM would infer from), use `simple-enum` for a fixed set of strings, and store timestamps as `text` with `default: () => 'CURRENT_TIMESTAMP'`. A unique constraint is declared with `@Unique([...])`, as in `schemas/attendance.ts`.

`backend/src/util/active-session.ts` shows the pattern for "find the one active row". You will add a similar helper for semesters.

#### What to build

Backend:
1. Add `SemesterEntity` in `backend/src/schemas/semesters.ts` (to be created), table name `semesters`: `id`, `term` (`Fall` or `Spring`), `year` (integer), `is_active` (boolean, default false), `is_archived` (boolean, default false), `created_at`. Unique on `term` and `year`. Register it in `schemas/index.ts`.
2. Create the migration with `npm run migrate:create -- src/migrations/AddSemesters`. `up()` creates the table and inserts one row for the current term and year with `is_active = 1`. Suggested: Jan to Jun is `Spring`, Jul to Dec is `Fall`, using `new Date()` inside `up()`. Write the rule in the PR description so the instructor can change it. `down()` drops the table.
3. Add a helper in `backend/src/util/semester.ts` (to be created) that returns the active semester, and a function that makes one semester active. Make the second function switch the flag in one `UPDATE` statement (for example set `is_active` to true only where `id` matches) so there is never a moment with two active rows. The sqlite connection is shared, so avoid long transactions (see the comment in `routes/students/remove.ts`).

Shared:
4. Add `Semester` and `Term` types in `shared/src/types/semester.ts` (to be created) and export them from `shared/src/types/index.ts`.

Tests:
5. Add `tests/backend/semesters.test.ts`: making a second semester active leaves exactly one active; the unique constraint rejects a duplicate term and year.
6. In `tests/backend/helpers.ts`, the `useTestApp()` `beforeEach` empties tables. Do not empty `semesters` there, because later issues need the migration-created active semester. Add `SemesterEntity` handling only if your tests insert extra semesters, and delete just those.
7. Add `semesters` to the table list in `tests/backend/db.test.ts`.

#### Edge cases and things to watch

- SQLite stores booleans as 0 and 1. Entity reads give `true` and `false`, raw query results give numbers.
- The migration must work on a database that already has students, sessions and exams. It only adds a table and one row, so check that those rows are untouched afterwards.
- Do not hardcode the year. Tests must not break when the calendar year changes.
- An archived semester should not be active. TERM-02 enforces this in the routes; you only need to be aware of it.

#### How to test

- `npm run typecheck`, `npm test`, `npm run test:e2e`.
- Existing-data check: copy `backend/data.sqlite` to `backend/data-test.sqlite` (delete it afterwards), then run `DB_PATH=./data-test.sqlite npm run migrate:run`, `npm run migrate:show` and `DB_PATH=./data-test.sqlite npm run migrate:revert`. Confirm the students are still there and the `semesters` table is gone after revert.
- Test that `down()` then `up()` also works in a vitest test: call the migration class directly with `db.createQueryRunner()`, as `tests/backend/schemas.test.ts` does for the old-schema case.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria

- [ ] Migration runs and reverts cleanly on a database that already has data.
- [ ] A test shows that making a second semester active leaves exactly one active semester.
- [ ] A test shows that the unique constraint rejects a duplicate term and year.

#### Out of scope

- Routes and pages to manage semesters are TERM-02.
- Adding `semester_id` to other tables is TERM-03, TERM-06, TERM-07 and later issues.
- Courses are TERM-14.

### TERM-02: Manage semesters

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: TERM-01

#### Summary

Give the instructor a page to list, create, activate and archive semesters, backed by admin-only API routes. This is how the instructor starts a new term without editing the database by hand.

#### Background

TERM-01 added the `semesters` table, the `Semester` type and a helper for the active semester (look in `backend/src/util/semester.ts`). An archived semester is one that is finished and kept for reference. Making it read-only is TERM-13, so here "archive" only sets a flag.

Routes in this repo live one per file under `backend/src/routes/<area>/` and are registered in `backend/src/app.ts` with `app.use('/api', router)`. Copy `routes/students/create.ts` for validation and error style (Joi schema, `createReply`, 409 on `SQLITE_CONSTRAINT_UNIQUE`), `routes/sessions/close.ts` for a `PATCH /:id/<action>` route, and `util/id.ts` (`toId`) for reading `:id`. Every route uses `requireAdmin` from `backend/src/middleware/auth.ts`.

On the frontend, copy `frontend/src/pages/StudentsPage.tsx`: it uses `<dialog className="modal">` with `showModal()` for the delete confirmation, and `components/Select.tsx` for dropdowns.

#### What to build

Backend (new folder `backend/src/routes/semesters/`):
1. `GET /api/semesters`: all semesters. Suggested order: `year DESC, term ASC` (Fall sorts before Spring, which puts the latest term first).
2. `POST /api/semesters` with `{ term, year }`. Validate with `joi`: term is `Fall` or `Spring`, year is an integer (Suggested: 2000 to 2100). Return 201 with the new row, not active and not archived. A duplicate returns 409, for example `Fall 2026 already exists`.
3. `PATCH /api/semesters/:id/activate`: uses the TERM-01 helper so exactly one semester is active afterwards. Unknown id returns 404 `Semester not found`. Suggested: an archived semester returns 409 `Archived semesters cannot be activated`.
4. `PATCH /api/semesters/:id/archive`: sets `is_archived`. Suggested: archiving the active semester returns 409 `Activate another semester first`, so there is never no active semester by accident. Archiving twice is a harmless 200.
5. Register the routes in `app.ts`. Every response uses the `{ success, data, error }` envelope via `createReply`.

Shared and frontend:
6. Add the API functions to `frontend/src/api.ts` using the `Semester` type.
7. Add `frontend/src/pages/SemestersPage.tsx` and a `/semesters` route in `frontend/src/App.tsx` wrapped like the other instructor pages. Add a "Semesters" link in `frontend/src/components/Nav.tsx`.
8. The page shows a table (term, year, status: Active, Archived or blank), a create form (Select for term, number input for year, default the current year), an "Activate" button, and an "Archive" button that opens an in-page `<dialog>` for confirmation. Do not use `window.confirm`. Show a loading state, an empty state ("No semesters yet") and the error text from the API.

#### Edge cases and things to watch

- Activate must never leave two active rows, even if two requests arrive together.
- Disable the Activate button on the active or archived row, and the Archive button on archived rows, but still enforce the same rules in the backend.
- CP-08 will later extend the create route to copy checkpoints. Keep create logic readable so that is an easy addition.

#### How to test

- `npm run typecheck`, `npm test`, `npm run test:e2e`.
- Add `tests/backend/routes/semesters.test.ts`. Follow the structure of `tests/backend/routes/students.test.ts`: one test that every route returns 401 `Not authenticated` without a login, then one `describe` per route.
- Manual: `npm run dev`, sign in as the instructor, create Spring and Fall of a different year, activate each in turn, archive one, try to archive the active one.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria

- [ ] Tests for each route, including setting a second semester active.
- [ ] Screenshot in the PR.
- [ ] Non-admin requests get 401 on every route.
- [ ] Archiving asks for confirmation in an in-page dialog.

#### Out of scope

- Making archived semesters read-only is TERM-13.
- The semester dropdown in the nav is TERM-09.
- Copying checkpoints on create is CP-08.
- Managing sections is TERM-10.

### TERM-03: Sections table

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `medium`, `critical`
- Size: M (2 points)
- Blocked by: TERM-01

#### Summary

Add a `sections` table so sections become records that belong to a semester, instead of a fixed list in code. The migration creates `A1`, `A2`, `B1`, `B2`, `C1` and `C2` for the semester that TERM-01 created. No existing code changes, so this is safe to merge alone.

#### Background

Today sections are a fixed list: `SECTIONS` and the `Section` type in `shared/src/util/sections.ts`. Students and sessions store the section name as an enum column with a database CHECK (see `backend/src/schemas/students.ts` and `schemas/sessions.ts`). That means a new section needs a code change.

A foreign key is a column that must point at an existing row in another table. `semester_id` will reference `semesters.id`, so a section cannot exist without its semester. A composite unique constraint (`semester_id` plus `name`) allows `A1` once per semester but again in a different semester.

Copy the entity style from `backend/src/schemas/attendance.ts` (`@Unique`, `@ManyToOne`, `@JoinColumn`). Copy the migration style from `backend/src/migrations/1796601600000-AddAuthSessions.ts`.

#### What to build

Backend:
1. Add `SectionEntity` in `backend/src/schemas/sections.ts` (to be created), table `sections`: `id`, `semester_id` (foreign key to `semesters`), `name` (text). Unique on `semester_id` and `name`. Register it in `backend/src/schemas/index.ts`.
2. Create the migration with `npm run migrate:create -- src/migrations/AddSections`. `up()` creates the table, finds the semester TERM-01 created (Suggested: the row with the lowest `id`), and inserts the six sections for it. `down()` drops the table.
3. Do not touch any code that uses `SECTIONS`. Later issues move off it.

Shared:
4. Add the type in `shared/src/types/section.ts` (to be created) and export it from `shared/src/types/index.ts`. The name `Section` is already taken by the string union in `util/sections.ts`, so Suggested: call the new type `SectionRecord`. Write the choice in the PR description.

Tests:
5. Add `SectionEntity` to the `useTestApp()` cleanup in `tests/backend/helpers.ts` only if your tests insert sections themselves. Do not empty the migration-created sections for every test, because TERM-04 and TERM-06 need them.
6. Add `sections` to the table list in `tests/backend/db.test.ts`.

#### Edge cases and things to watch

- If `up()` cannot find a semester it must fail loudly, not insert sections with a null semester.
- Section names are case-sensitive text. Keep the exact names `A1`, `A2`, `B1`, `B2`, `C1`, `C2`.
- `down()` must work. Nothing references `sections` yet, so a plain `DROP TABLE` is enough.
- Check the migration against a copy of a database that already has data, so you know it does not touch students or sessions.

#### How to test

- `npm run typecheck`, `npm test`, `npm run test:e2e`.
- Add a test (suggested file `tests/backend/schemas.test.ts`, next to the existing constraint tests) that checks: six sections exist for the one semester after migration, the names are the expected six, and inserting the same `semester_id` and `name` twice fails with a UNIQUE error. Create a second semester in the test to show the same name is allowed there.
- Manual: `DB_PATH=./data-test.sqlite npm run migrate:run`, then `npm run migrate:revert`, using a copy of `backend/data.sqlite` (delete the copy afterwards).
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria

- [ ] Migration runs and reverts cleanly.
- [ ] A test shows the six sections exist for the TERM-01 semester and that a duplicate name in one semester is rejected.

#### Out of scope

- Moving students to enrollments is TERM-04 and TERM-05.
- Moving sessions to `section_id` is TERM-06.
- Routes and pages to add or rename sections are TERM-10.
- Removing `SECTIONS` is TERM-11.

### TERM-04: Enrollments table

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `hard`, `critical`
- Size: L (3 points)
- Blocked by: TERM-03

#### Summary

Add an `enrollments` table: one row says "this student is in this section for this semester". The migration copies every student's current `students.section` into an enrollment for the first semester. This is the foundation that lets a student have a different section each term. The old column stays, so nothing breaks.

#### Background

`students.section` stores one section name per student forever. A student who repeats the course, or a new term, cannot be represented. An enrollment links three things: the student, the semester, and the section row from TERM-03 (which itself belongs to a semester).

A data migration is a migration that moves existing rows, not only the structure. These are the riskiest kind, because a bug can silently lose or duplicate data. That is why the acceptance criteria ask for a test that counts rows before and after.

Read `backend/src/schemas/exam_submissions.ts` (a table with two foreign keys and a composite unique) and `tests/backend/schemas.test.ts` (how migrations are tested against old data).

#### What to build

Backend:
1. Add `EnrollmentEntity` in `backend/src/schemas/enrollments.ts` (to be created), table `enrollments`: `id`, `student_id`, `semester_id`, `section_id`, each a foreign key. Unique on `student_id` and `semester_id` (one section per student per semester). Register it in `schemas/index.ts`.
2. Create the migration with `npm run migrate:create -- src/migrations/AddEnrollments`. `up()` creates the table and then copies every student into an enrollment for the first semester (lowest `id`, the one TERM-01 created), matching the section by name against `sections` for that semester. One `INSERT INTO enrollments (...) SELECT ... FROM students JOIN sections ON ...` is enough.
3. `down()` drops the table. `students.section` was never changed, so the original state comes back. Add a short comment about that.
4. Keep `students.section` and every reader of it as is. TERM-05 starts using enrollments.

Shared:
5. Add an `Enrollment` type in `shared/src/types/enrollment.ts` (to be created), exported from `shared/src/types/index.ts`.

Tests:
6. Add the migration test. `createDb(':memory:')` has already run every migration on an empty database, so call your migration class directly: call `down()` with `db.createQueryRunner()`, insert students in each of the six sections, call `up()`, then assert.
7. Add `EnrollmentEntity` to the cleanup list in `useTestApp()` in `tests/backend/helpers.ts`, before `StudentEntity`, so foreign keys do not block clearing students. Add `enrollments` to `tests/backend/db.test.ts`.

#### Edge cases and things to watch

- A plain inner `JOIN` silently skips a student whose section has no matching row. The test must compare counts: number of students equals number of enrollments, and each enrollment's section name equals that student's `section`.
- Students created after this migration but before TERM-05 would have no enrollment. That is expected for now.
- The unique constraint on `student_id` and `semester_id` is what stops a student from being in two sections in one term. Test that inserting a second enrollment for the same pair fails.
- Foreign key enforcement is off while TypeORM runs migrations (see `beforeMigration` in the better-sqlite3 query runner) but on in your test code, so insert parents before children when testing.
- Run it on a copy of the real `backend/data.sqlite` too.

#### How to test

- `npm run typecheck`, `npm test`, `npm run test:e2e`.
- Test file: `tests/backend/schemas.test.ts` (or a new `tests/backend/enrollments.migration.test.ts`).
- Manual: copy `backend/data.sqlite` to `backend/data-test.sqlite` (delete afterwards), run `DB_PATH=./data-test.sqlite npm run migrate:run`, compare counts with sqlite (`select count(*) from students; select count(*) from enrollments;`), then `npm run migrate:revert`.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria

- [ ] Migration test: given students in each section, after migration each has exactly one matching enrollment.
- [ ] `down()` restores the original state.
- [ ] A test shows a student cannot have two enrollments in one semester.

#### Out of scope

- Changing the students routes or page is TERM-05.
- Reading enrollments for attendance is TERM-06.
- Dropping `students.section` is TERM-11.

### TERM-05: Students are managed through enrollments

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: TERM-04

#### Summary

The students routes and the Students page now work through enrollments for a chosen semester (default: the active one). Removing a student removes only their enrollment, and the instructor can enroll an existing student into the current semester. For the instructor the page looks and behaves as before.

#### Background

After TERM-04, the section of a student for a term is in the `enrollments` table, but the routes in `backend/src/routes/students/` (`list.ts`, `create.ts`, `update.ts`, `remove.ts`) still read and write `students.section`. Today `DELETE /api/students/:id` deletes the student together with their attendance and exam submissions.

Other code still reads `students.section`: `routes/attendance/mark.ts` and `status.ts`, `routes/sessions/get.ts`, `list.ts` and `export.ts`, `routes/dashboard/get.ts`, and `backend/scripts/seed-demo.ts`. TERM-06 and TERM-08 move those over. Until then `students.section` must keep matching what the instructor sees in the active semester.

#### What to build

Backend:
1. `GET /api/students?semester_id=&section=`: students enrolled in that semester, joined to the section name. Default semester is the active one (helper from TERM-01). Keep the old ordering and the same `section` filter by name. Validate `semester_id` as a positive integer (400 otherwise). Suggested: unknown semester returns 404 `Semester not found`.
2. `POST /api/students`: body as today plus optional `semester_id`. Create the student and the enrollment together. Keep the 409 `Roll number X already exists` when the roll number exists, because the new action in step 5 is how to reuse an existing student. Also set `students.section`.
3. `PUT /api/students/:id`: update name, email, roll number on the student. If `section` is sent, change it on the enrollment for that semester (404 `Student is not enrolled in this semester` if there is none). Suggested: write `students.section` only when the semester is the active one.
4. `DELETE /api/students/:id?semester_id=`: delete only the enrollment, keep the student record, the same `{ deleted: true }` response. Suggested: leave attendance and submissions untouched, and write the choice in the PR.
5. New route (Suggested: `POST /api/enrollments` with `{ roll_number, section, semester_id? }`, in `routes/students/enroll.ts`): enroll an existing student. 404 if the roll number is unknown, 409 if already enrolled that semester. Returns the student in the new shape.
6. `backend/scripts/seed-demo.ts` inserts students directly. Update it to create enrollments too, or the demo students vanish from the page.

Shared:
7. Update `shared/src/types/student.ts`. Suggested: keep `section` as the section name and add `section_id` and `semester_id`. Update `StudentUpdateInput` and the bulk types only if you change them.

Frontend:
8. Update `frontend/src/pages/StudentsPage.tsx` and `frontend/src/api.ts` to the new shape. Add an "Enroll existing student" button (a `<dialog>` with roll number and section, like the existing add dialog). Change the delete dialog text: it currently says attendance and submissions are deleted, which is no longer true. Rename the button to "Remove".
9. Check every other caller of the students API (`grep -rn getStudents frontend/src`).

#### Edge cases and things to watch

- Student and enrollment must be written together, so a failure does not leave a student with no enrollment. `routes/students/remove.ts` shows `db.transaction` and its caveat about the shared connection.
- `insertStudent` in `tests/backend/helpers.ts` inserts straight into `students`. Make it create the enrollment too (find the semester and section row), or the existing tests stop seeing those students.
- Joining on section name must use the section row of the same semester.

#### How to test

- `npm run typecheck`, `npm test`, `npm run test:e2e`.
- Update `tests/backend/routes/students.test.ts` (the delete test expects attendance and submissions to be removed) and `tests/e2e/students.spec.ts`. Add tests for: listing by semester, enrolling an existing student, 409 on a double enrollment, removing keeps the student row.
- Manual: `npm run seed:demo`, open the Students page, add, edit, remove, then enroll the removed student again.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria

- [ ] Existing student tests updated and passing. New tests for semester filtering.
- [ ] Students page works exactly as before for the active semester.
- [ ] Removing a student from a semester keeps the student record. Test this.
- [ ] The seed script still produces visible students.

#### Out of scope

- Bulk import into a semester is TERM-12.
- Sessions and attendance reading enrollments is TERM-06. Dashboard is TERM-08.
- Dropping `students.section` is TERM-11.
- The semester switcher UI is TERM-09.

### TERM-06: Sessions belong to a semester and section

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: TERM-04

#### Summary

Every attendance session now belongs to a semester and a section row, and marking attendance checks the student's enrollment for that semester. Session lists are filtered by semester. Instructors and students see no difference during the active semester.

#### Background

Today a session stores the section as a name in `sessions.section` (`backend/src/schemas/sessions.ts`). `routes/attendance/mark.ts` compares `student.section` with `session.section`. Both columns stay until TERM-11, so keep writing `sessions.section` on create.

You will add two columns to `sessions`: `semester_id` and `section_id`. SQLite has two traps. First, `ALTER TABLE ... ADD COLUMN` cannot add a `NOT NULL` column without a default, so add the columns as nullable, fill every existing row, and treat them as always set in code. Second, `DROP COLUMN` can fail on a column that has a foreign key (check the SQLite docs for the version bundled with better-sqlite3). If `npm run migrate:revert` fails, rebuild the table in `down()`: create the table without the new columns, copy rows, drop the old one, rename. Foreign keys are off while migrations run, so that is allowed. Read `backend/src/migrations/1796947200000-ExamWindow.ts` for the add-column style.

#### What to build

Backend:
1. Add `semester_id` and `section_id` (foreign keys) to `SessionEntity`, plus a migration (`npm run migrate:create -- src/migrations/AddSessionSemester`). `up()` sets `semester_id` to the first semester and `section_id` to the section row of that semester with the same name as `sessions.section`.
2. `POST /api/sessions`: keep the body (`section` name, `name`, `max_marks`, `expires_at`) and add optional `semester_id` (default: active). Look up the section row; unknown name returns 400. Store `section`, `semester_id`, `section_id`. The "only one active session" rule stays global.
3. `GET /api/sessions?semester_id=`: filter by semester (default active). `present_count` and `total_students` come from enrollments for that section and semester.
4. `POST /api/attendance/mark`: find the student by roll number, then their enrollment in the session's semester. No enrollment, or a different `section_id`, returns the existing 409 `This roll number isn't in the section currently running`. Keep the other checks and messages.
5. Anything else that counts or lists the students of a session's section must use enrollments, or its numbers will disagree with the list: `routes/sessions/get.ts`, `routes/sessions/export.ts`, `routes/attendance/status.ts`.

Shared:
6. Add `semester_id` and `section_id` to the session types in `shared/src/types/session.ts`.

Frontend:
7. Update `frontend/src/pages/SessionsPage.tsx`, `frontend/src/api.ts` and `AttendancePage.tsx` to the new shapes. The section dropdown still uses the fixed list until TERM-10.

#### Edge cases and things to watch

- The migration must work on a database that has sessions and attendance. Check that every session gets non-null `semester_id` and `section_id`, and attendance rows are untouched.
- A student enrolled in A1 for this semester but with `students.section` still B2 must be judged by the enrollment.
- Tests that insert sessions directly with `insertRow(t.db, SessionEntity, ...)` must now set the two ids. Add a helper in `tests/backend/helpers.ts` instead of repeating it.

#### How to test

- `npm run typecheck`, `npm test`, `npm run test:e2e`.
- Update `tests/backend/routes/sessions.test.ts`, `tests/backend/routes/attendance.test.ts` and `tests/e2e/sessions-attendance.spec.ts`. Add tests for the semester filter and for a student whose enrollment section differs from `students.section`.
- Manual: start a session for A1, open `/attendance`, mark a student in A1 (works) and one in B1 (409).
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria

- [ ] Existing session and attendance tests updated and passing.
- [ ] Creating a session and marking attendance works end to end.
- [ ] Migration runs and reverts cleanly on a database that has sessions.
- [ ] Session detail, export and attendance status use enrollments.

#### Out of scope

- Instructor overriding attendance is ATT-02.
- Dashboard is TERM-08. Semester switcher is TERM-09.
- Dropping `sessions.section` is TERM-11.
- Blocking writes to archived semesters is TERM-13.

### TERM-07: Exams belong to a semester

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `easy`
- Size: S (1 point)
- Blocked by: TERM-01

#### Summary

Exams belong to a semester. New exams are tagged with the active semester, existing exams are tagged with the first semester by a migration, and `GET /api/exams` returns only one semester's exams. The frontend needs no change.

#### Background

An exam is a row in `exams` (`backend/src/schemas/exams.ts`). Students open exams by `share_token`, which does not change. Only the instructor's list (`backend/src/routes/exams/list.ts`) and the create route (`create.ts`) change. TERM-01 added semesters and a helper for the active one in `backend/src/util/semester.ts`. Reuse it.

SQLite note: `ALTER TABLE ... ADD COLUMN` cannot add a `NOT NULL` column without a default. Add `semester_id` as nullable with a foreign key to `semesters`, fill every existing row in the same migration, and treat it as always set in code. Also, `DROP COLUMN` can fail on a column that has a foreign key. If `npm run migrate:revert` fails, rebuild the table in `down()`. Read `backend/src/migrations/1796860800000-AddExamStory.ts` for the add-column style.

#### What to build

Backend:
1. Add `semester_id` to `ExamEntity` and create a migration (`npm run migrate:create -- src/migrations/AddExamSemester`). `up()` adds the column and sets it to the first semester's id for all existing exams. `down()` removes it.
2. `POST /api/exams`: set `semester_id` to the active semester. No new body field. Suggested: if there is no active semester, return 409 `No active semester`.
3. `GET /api/exams?semester_id=`: filter by it, default active. Add a small Joi query schema like the one in `routes/dashboard/get.ts`: `semester_id` is a positive integer, otherwise 400. Add `.addSelect('e.semester_id', 'semester_id')` to the query builder.
4. Add `semester_id` to `ExamRow` and `ExamListItem` in `shared/src/types/exam.ts`.

#### Edge cases and things to watch

- Check the migration on a database that already has exams. No exam may end with a null `semester_id`.
- The filter must not hide exams from the exam submissions and export routes, which are by exam id.
- Existing tests insert exams directly with `insertRow(t.db, ExamEntity, ...)`, for example in `tests/backend/routes/dashboard.test.ts` and `exams.test.ts`. Rows with no `semester_id` would be filtered out of the list. Pass the active semester's id in those tests, or add a small helper to `tests/backend/helpers.ts`.
- Do not add anything for students; the public exam routes are unchanged.

#### How to test

- `npm run typecheck`, `npm test`, `npm run test:e2e`.
- Update `tests/backend/routes/exams.test.ts`. Add: a new exam gets the active semester; list returns only the requested semester; list defaults to active; bad `semester_id` returns 400.
- Manual: `curl` with the instructor session cookie, `GET /api/exams` and `GET /api/exams?semester_id=2`.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria

- [ ] Tests for the filter.
- [ ] Migration runs and reverts cleanly on a database that has exams.
- [ ] New exams get the active semester.

#### Out of scope

- Semester switcher in the UI is TERM-09.
- Dashboard totals per semester are TERM-08.
- Blocking exam changes in archived semesters is TERM-13.

### TERM-08: Dashboard scoped to a semester

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `easy`
- Size: S (1 point)
- Blocked by: TERM-05, TERM-06

#### Summary

The dashboard shows data for one semester only (default: the active one), so numbers from earlier terms no longer mix in. The response shape is unchanged and the frontend needs no change.

#### Background

`backend/src/routes/dashboard/get.ts` builds one row per student. Today it reads all students (filtered by `students.section`), counts all sessions per section name, counts all attendance per student, sums all exam scores per student, and sums the marks of every exam. After TERM-05, TERM-06 and TERM-07, students are linked to semesters through enrollments, and sessions and exams carry `semester_id`. Reuse the active-semester helper from TERM-01 (`backend/src/util/semester.ts`).

The route already uses one grouped query per number, not one query per student. Keep that.

#### What to build

Backend:
1. Extend the query schema with `semester_id` (positive integer, default: active semester). Same validation style as the `section` parameter: 400 on a bad value. Suggested: unknown semester returns 404 `Semester not found`.
2. Students: read them from enrollments of that semester, with the section name from the section row. The optional `section` filter keeps working by name.
3. `sessions_total`: count the sessions of that semester per section row.
4. `sessions_present`: count attendance rows only for sessions of that semester.
5. `total_score` and `total_possible`: use only exams (and their submissions) of that semester.
6. Keep `DashboardRow` and the rounding of `attendance_pct` as they are.

#### Edge cases and things to watch

- Attendance and submissions from other semesters must not leak into a student's counts. That is the main bug to prevent.
- A student enrolled in two semesters appears in each semester's dashboard with that semester's numbers only.
- No sessions gives 0 percent, as today.
- Existing dashboard tests insert sessions and exams directly. Update their fixtures to include `semester_id`, `section_id` and enrollments, using shared helpers in `tests/backend/helpers.ts`.

#### How to test

- `npm run typecheck`, `npm test`, `npm run test:e2e`.
- Update `tests/backend/routes/dashboard.test.ts`. Add a test with two semesters: one student enrolled in both, different sessions, attendance, exams and scores in each, and assert each semester's response contains only its own numbers. Also test the default (active) and an invalid `semester_id`.
- Manual: `curl` the dashboard with `?semester_id=` for two semesters and compare with the page.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria

- [ ] Test with two semesters of data shows no mixing.
- [ ] Default (no `semester_id`) uses the active semester.
- [ ] Existing dashboard tests updated and passing.

#### Out of scope

- Semester switcher is TERM-09.
- Low-attendance alerts are ATT-04, and counting only closed sessions belongs there.
- Section-level analytics are not part of this issue.

### TERM-09: Semester switcher

- Parent: Semesters, sections, and enrollment
- Labels: `frontend`, `medium`
- Size: M (2 points)
- Blocked by: TERM-02, TERM-05, TERM-06, TERM-07, TERM-08

#### Summary

The instructor gets a semester dropdown in the sidebar. Whatever semester is picked decides which students, sessions, exams, and dashboard numbers every instructor page shows. The choice is remembered in the browser, so it survives a page reload.

#### Background

After TERM-05 to TERM-08, the backend can filter students, sessions, exams, and the dashboard by `semester_id`. Today nothing in the frontend sends it, so every page silently shows the active semester. This issue is the missing UI half.

`frontend/src/components/Nav.tsx` is the instructor sidebar (links, a theme toggle, Logout). It only renders inside `ProtectedRoute` in `frontend/src/App.tsx`, so it is already instructor-only. The theme toggle stores its value with `localStorage.theme`; copy that style for the semester.

All requests go through `request()` in `frontend/src/api.ts`. Pages call the `api.*` functions inside `useEffect`, for example `useEffect(load, [section])` in `StudentsPage.tsx`. Dropdowns use the custom `frontend/src/components/Select.tsx` (not a native select). Its values must be strings, so use `String(semester.id)`.

#### What to build

Frontend:
1. In `api.ts`, add a call to list semesters (the route comes from TERM-02) and a small helper that reads and writes the selected semester id in `localStorage`. Suggested key: `semester_id`.
2. In `Nav.tsx`, add a `Select` with `label="Semester"`. Options read like `Fall 2026`, with `(active)` or `(archived)` added when it applies. Selection rule: the stored id if it is still in the list, otherwise the active semester, otherwise the first one.
3. When the instructor changes the dropdown, save it and make the current page refetch. Suggested: a small React context (a new file such as `frontend/src/semester.tsx`) that exposes the selected id, and each page adds it to its `useEffect` dependencies. A full `window.location.reload()` also satisfies the criteria but loses unsaved form input. Write your choice in the PR description.
4. Send `semester_id` from `api.ts` on every call whose backend route accepts it: students (list, create), sessions (list, create), exams (list), dashboard. Check each route first. `POST /api/sessions` validates its body with a strict Joi schema, so an unexpected key causes a 400.
5. Show a loading state while semesters load and a short error text if the list fails. A failed list must not hide the other nav links.

#### Edge cases and things to watch

- Creating data while viewing a non-active semester: students and sessions should go into the viewed semester. Per TERM-07, new exams always go to the active semester, so an exam created while viewing an older semester will not appear in that list. Do not change the backend here, but mention it in the PR.
- Public pages (`AttendancePage.tsx`, `ExamPage.tsx`) have no nav and must not use the switcher.
- A stale id in `localStorage` (cleared data, other browser) must fall back, not break every page.
- Archived semesters are only labelled here. Making them read-only is TERM-13.

#### How to test

- `npm run typecheck`, `npm test`, `npm run test:e2e`. Follow the definition of done in docs/github-issues.md.
- Add `tests/e2e/semesters.spec.ts` (to be created). Create a second semester and one student in it through the API, use `selectOption(page, 'Semester', ...)` from `tests/e2e/helpers.ts`, and check that the Students list changes. Existing specs use `selectOption(page, 'Section', ...)` with exact names, so the new label does not clash.
- Manual: pick another semester, open Students, Sessions, Exams, and Dashboard, then reload the browser and confirm the choice stays.

#### Acceptance criteria

- [ ] Changing the semester reloads data on the current page.
- [ ] Students, sessions, exams, and dashboard all follow the switcher.
- [ ] The choice survives a browser reload, and a stale stored id falls back to the active semester.

#### Out of scope

- Read-only banner and disabled buttons for archived semesters: TERM-13.
- Course dropdown: TERM-14.
- Section dropdown contents: TERM-10.

### TERM-10: Manage sections

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `frontend`, `medium`
- Size: M (2 points)
- Blocked by: TERM-02, TERM-05, TERM-06

#### Summary

Sections stop being a fixed list in code and become records the instructor can add, rename, and remove for each semester. Every section dropdown in the frontend then shows the sections of the selected semester, read from the API.

#### Background

TERM-03 added the `sections` table (`id`, `semester_id`, `name`, unique on `semester_id` and `name`). TERM-04 to TERM-06 moved students and sessions to `section_id`. The old fixed list, `SECTIONS` in `shared/src/util/sections.ts`, is still used in these places:

- `frontend/src/pages/StudentsPage.tsx`, `SessionsPage.tsx`, `DashboardPage.tsx`: each builds a `SECTION_OPTIONS` list from `SECTIONS` for a `Select`. StudentsPage has two (page filter and the add form), and SessionsPage also has a filter.
- Backend validators in `backend/src/routes/students/create.ts`, `update.ts`, `bulk-create.ts` and `sessions/create.ts` use `Joi.valid(...SECTIONS)`. A section named `D1` would be rejected there, so these must validate against the database instead.

For the route pattern, copy `backend/src/routes/students/update.ts` (Joi body, `requireAdmin`, `toId`, 404 and 409 replies).

#### What to build

Backend (all admin only, one file per route under `backend/src/routes/sections/`, registered in `app.ts`). Suggested paths:
1. `GET /api/semesters/:id/sections` returns the sections of that semester ordered by name. 404 if the semester does not exist.
2. `POST /api/semesters/:id/sections` with `{ name }`. Trim the name, require 1 to 20 characters (Suggested limit). Duplicate name in the same semester returns 409.
3. `PUT /api/sections/:id` with `{ name }` to rename. Same validation and 409 on a duplicate.
4. `DELETE /api/sections/:id`. If any enrollment or session uses it, return 409 with counts, for example `Section A1 has 12 students and 3 sessions. Move or remove them first.`
5. Replace the `SECTIONS` checks in the four routes above with a lookup in the `sections` table for the request's semester.

Frontend:
6. On the semesters page from TERM-02, add a sections panel for the selected semester: list, add, rename, delete. Delete uses an in-page `<dialog>` like the one in `StudentsPage.tsx`. Show loading, error, and empty states.
7. Add one shared way to load the selected semester's sections (Suggested: a small hook in `frontend/src` that returns `{ id, name }[]`) and use it in the three pages. With no sections, show "No sections yet" instead of an empty dropdown.
8. Change the `Section` type in `frontend/src/api.ts` to `string` where needed. Removing the type itself is TERM-11.

#### Edge cases and things to watch

- Legacy columns: `students.section` and `sessions.section` still exist until TERM-11 and have a database CHECK that only allows `A1` to `C2` (see `tests/backend/schemas.test.ts`, "enforces the section CHECK"). A section named `D1` cannot be written to them. Check how TERM-05 and TERM-06 handle these columns. If the routes still write them, ask in the issue comments how to proceed before choosing a fix.
- Renaming changes `sections.name` only. Make sure no code still reads the old copy in the legacy columns.
- Keep dropdown values stable if you use ids: `Select` needs strings.

#### How to test

- `npm run typecheck`, `npm test`, `npm run test:e2e`. Follow the definition of done in docs/github-issues.md.
- New `tests/backend/routes/sections.test.ts` (to be created): each route, duplicate name, delete blocked by a student, delete blocked by a session, unknown semester, non-admin gets 401. Update the students and sessions tests that relied on `SECTIONS`.
- Manual: add section `D1`, create a student and a session in it, rename it, then try to delete it.

#### Acceptance criteria

- [ ] No frontend file imports `SECTIONS`.
- [ ] A newly added section can be used to create a student and a session.
- [ ] Deleting a section with students or sessions is rejected with a message that names the counts.

#### Out of scope

- Removing `SECTIONS`, the `Section` type, and the legacy columns: TERM-11.
- The per-row report for bulk import: TERM-12.

### TERM-11: Remove the legacy section columns

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `medium`
- Size: M (2 points)
- Blocked by: TERM-10, TERM-12

#### Summary

Cleanup after the section migration. The old `section` columns on `students` and `sessions` are dropped, and the hardcoded `SECTIONS` list and `Section` type are deleted. After this issue, enrollments and the `sections` table are the only source of truth.

#### Background

For several issues the old and new data lived side by side so nothing broke. `students.section` and `sessions.section` are still real columns, created in `backend/src/migrations/1796428800000-InitialSchema.ts` with a CHECK that only allows `A1` to `C2`. The entities in `backend/src/schemas/students.ts` and `sessions.ts` still import `SECTIONS`.

A migration is a versioned script that changes the database. Yours must have a working `down()`, and it must work on a database with data (see the migration rules in docs/github-issues.md). Existing migrations such as `AddSessionName` use `ALTER TABLE ... DROP COLUMN`. SQLite supports this in recent versions, but only when nothing else refers to the column. Assumption: verify it works here, and if SQLite refuses, rebuild the table instead.

#### What to build

1. Create the migration with `npm run migrate:create -- src/migrations/DropLegacySectionColumns`. In `up()`, first check that no session has a null `section_id`. If one does, throw a clear error instead of losing data. Then drop `students.section` and `sessions.section`.
2. In `down()`, add both columns back and fill them: `students.section` from the student's most recent enrollment, `sessions.section` from its `section_id`. Students with no enrollment need some value because the column was NOT NULL. Decide a fallback and write it in the PR. Suggested: the first section name that exists, or `A1`.
3. Remove the `section` fields from `StudentEntity` and `SessionEntity`.
4. Delete `shared/src/util/sections.ts`, remove its export from `shared/src/util/index.ts`, and replace the `Section` type in `shared/src/types/` (`student.ts`, `session.ts`, `dashboard.ts`, `attendance.ts`) with the shapes TERM-05 and TERM-06 introduced, or with `string` where a plain name is shown.
5. Fix every remaining user:
   - `backend/scripts/seed-demo.ts` must create the demo students through a semester, section, and enrollment.
   - `tests/shared/sections.test.ts`: delete.
   - `tests/backend/routes/students.test.ts` ("accepts every known section"), `tests/backend/schemas.test.ts` ("enforces the section CHECK"), `tests/backend/helpers.ts` (`insertStudent`), and `tests/backend/routes/attendance.test.ts` (`Section` type).
   - `tests/e2e/helpers.ts` has its own local `Section` type. Change it to `string`.

#### Edge cases and things to watch

- The grep in the acceptance criteria also reads `backend/scripts` and `backend/src/migrations`. Do not write the word `SECTIONS` in a migration comment.
- If a section from TERM-10 has a name outside `A1` to `C2`, the old CHECK would reject it when `down()` restores the column. Describe what you did in the PR.
- Test the migration on a copy of a database that has students, sessions, and several enrollments, then run `npm run migrate:revert`.

#### How to test

- `npm run typecheck`, `npm test`, `npm run test:e2e`. Follow the definition of done in docs/github-issues.md.
- `grep -r SECTIONS backend frontend shared` must print nothing.
- Add a migration test next to the existing `db.test.ts` and `schemas.test.ts` style: seed data, run `up`, check columns are gone and rows intact, run `down`, check the section values are back.

#### Acceptance criteria

- [ ] `grep -r SECTIONS backend frontend shared` finds nothing.
- [ ] Migration reverts cleanly and restores the columns from enrollments.
- [ ] The seed script still works (`npm run seed:demo`).

#### Out of scope

- Any new feature. This issue only removes code and columns.

### TERM-12: Bulk import into a semester

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `frontend`, `medium`
- Size: M (2 points)
- Blocked by: TERM-05

#### Summary

The instructor can paste a class list into a chosen semester. Roll numbers that already exist get a new enrollment instead of a duplicate student, and the page shows what happened to every row: created, enrolled, or rejected with a reason. This matters at the start of each semester, when most students are returning or repeating.

#### Background

`backend/src/routes/students/bulk-create.ts` handles `POST /api/students/bulk` today. It validates the whole array with one Joi schema and is all-or-nothing: one bad row returns a 400 and nothing is inserted. Valid rows are written with `INSERT OR IGNORE`, so existing roll numbers are silently skipped, and the response is only `{ inserted, skipped }` (type `BulkCreateStudentsResult` in `shared/src/types/student.ts`).

On the frontend, the "Bulk import" dialog in `frontend/src/pages/StudentsPage.tsx` takes one line per student as `roll, section, email, name`, calls `api.bulkAddStudents`, and closes on success.

Since TERM-05, a student record is separate from the student's enrollment (student, semester, section). Copy the way TERM-05's create route writes both, so the legacy `students.section` stays filled until TERM-11.

#### What to build

Backend:
1. Accept `semester_id` in the body (default: the active semester). 404 `Semester not found` if it does not exist.
2. Validate each row on its own instead of the whole array. Reuse the existing item rules (`roll_number`, `name`, `section`, `email`). The `section` value must be the name of a section of that semester, looked up in the database, not from `SECTIONS`.
3. Per row:
   - roll number unknown: create the student and the enrollment, status `created`.
   - roll number exists and is not enrolled in this semester: create the enrollment only, status `enrolled`. Do not change the existing name or email (the current e2e test already expects this).
   - roll number exists and is already enrolled in this semester (any section): `rejected`. Suggested reason: `Already enrolled in section A1`.
   - roll number repeated earlier in the same file: `rejected`, `Duplicate roll number in this import`.
   - invalid fields or unknown section: `rejected` with the validation message.
4. Response, Suggested: `{ rows: [{ row: 1, roll_number: '2024-1-60-001', status: 'created', reason?: string }], created: 2, enrolled: 1, rejected: 1 }`, status 200. Row numbers are 1-based and match the textarea lines. Still return 400 for a missing or empty `students` array.
5. Run the import in one `db.transaction`, as `students/remove.ts` does. Read its `ponytail:` comment about the shared SQLite connection. Suggested: reject more than 500 rows with a 400.

Shared:
6. Replace `BulkCreateStudentsResult` and add `semester_id` to `BulkCreateStudentsInput`.

Frontend:
7. After "Import", keep the dialog open and show the counts and a table (row, roll number, status, reason). Highlight rejected rows. Disable the button while the request runs. Reload the roster in the background and close with a "Done" button.

#### Edge cases and things to watch

- This changes behaviour on purpose: bad rows no longer block good ones. Rewrite the test "is all-or-nothing" and the e2e test "bulk import rejects an invalid section" accordingly.
- The e2e test for re-importing `1106` currently expects the dialog to close. It will now show a rejected row.
- Legacy column CHECK (see TERM-10): a section name outside `A1` to `C2` may fail on `students.section` until TERM-11. Do not hide that failure as an unexplained 500.
- Use fake roll numbers such as `2024-1-60-001` in tests.

#### How to test

- `npm run typecheck`, `npm test`, `npm run test:e2e`. Follow the definition of done in docs/github-issues.md.
- Update `tests/backend/routes/students.test.ts` (bulk block) and `tests/e2e/students.spec.ts`.
- Manual: import a file with one new roll, one existing roll from another semester, one repeated roll, one bad email, one unknown section, and check each row's status.

#### Acceptance criteria

- [ ] Tests for a mixed file with new, existing, and invalid rows.
- [ ] The report names the reason for every rejected row.

#### Out of scope

- Blocking imports into archived semesters: TERM-13.
- Removing `SECTIONS`: TERM-11.

### TERM-13: Archived semesters are read-only

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: TERM-09

#### Summary

Once a semester is archived, its data is frozen. The backend rejects every change to it, and the instructor pages show a banner and disable the edit buttons. Old results can then be read and exported without anyone changing them by accident.

#### Background

TERM-02 added archiving: a semester has an `is_archived` flag. Right now nothing enforces it, so an archived semester can still be edited. The rule must live in the backend. Disabling buttons only helps honest users, since anyone can send the request with curl.

Every row you need to protect hangs off a semester: enrollments, sections, sessions, attendance, exams, and exam submissions (through the session or exam). For a route that takes an id, such as `PATCH /api/sessions/:id/close`, look up the row first and use its `semester_id`. Never trust a `semester_id` sent by the client for an existing row.

The write routes today are in `backend/src/routes/students/` (create, update, remove, bulk), `sessions/` (create, close), `attendance/mark.ts`, `exams/` (create, start, submit), plus the sections routes from TERM-10. Errors go out through `createReply`, as in every route.

#### What to build

Backend:
1. Add one helper in `backend/src/util/` (to be created, for example `archive-guard.ts`). Given a semester id, it tells the route whether that semester is archived. Keep it small so later epics can reuse it for checkpoints, assignments, and so on.
2. In each write route, resolve the semester and call the helper before changing anything. When archived, return 409 with `This semester is archived and cannot be changed`. Order of checks, Suggested: 404 for a missing row first, then 409.
3. Cover these writes: create, update, remove, and bulk import of students and enrollments; create and close sessions; mark attendance; create exams; start and submit an exam; create, rename, and delete sections.
4. Reads and exports (`GET` routes, session export, exam export) keep working.

Frontend:
5. A banner component (to be created) shown at the top of every instructor page when the selected semester from TERM-09 is archived. Suggested text: `This semester is archived. It is read-only.`
6. Disable every edit control on `StudentsPage.tsx` (Add student, Bulk import, Edit, Delete), `SessionsPage.tsx` (start form, close buttons), `ExamsPage.tsx` (create form), and the sections panel on the semesters page. A `<fieldset disabled>` around a form disables all its inputs at once.
7. Any 409 from the backend still appears in the page's existing `error` text.

#### Edge cases and things to watch

- Check what TERM-02 does when an active semester is archived. If an archived semester can still be the default "active" one, new exams (which go to the active semester, TERM-07) would be blocked. Decide a sensible behaviour and write it in the PR.
- A class session or exam may be open when its semester gets archived. Student writes (attendance, exam submit) must also be rejected with the same 409, so the public pages need to show that message, not a blank error.
- Do not block moving a student between other semesters because one of their enrollments is archived. Check the semester of the row you are changing.
- Un-archiving is not part of this issue.

#### How to test

- `npm run typecheck`, `npm test`, `npm run test:e2e`. Follow the definition of done in docs/github-issues.md.
- Add backend tests (Suggested: a new `tests/backend/routes/archived.test.ts`) with one archived semester containing a student, a session, and an exam. Call at least one write route per area and expect 409, then confirm the GET routes still succeed.
- Extend `tests/e2e/semesters.spec.ts` if it exists from TERM-09: select an archived semester, see the banner, check the buttons are disabled.
- Manual: archive a test semester, switch to it, try every button.

#### Acceptance criteria

- [ ] Tests for at least one write route in each area.
- [ ] Screenshot of the banner.
- [ ] Reads and exports for an archived semester still work.

#### Out of scope

- Un-archiving a semester.
- Course-level permissions: TERM-16.

### TERM-14: Courses

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: TERM-09

#### Summary

The portal can hold more than one course on the same server. Each semester belongs to a course, and instructors with more than one course pick the course first, then the semester. With only one course, the UI looks exactly as before.

#### Background

Today the whole app is implicitly one course. Semesters (TERM-01) have no course. This issue adds a course record and links semesters to it. All other data (students, sessions, exams) already hangs off a semester, so it follows the course through the semester, and no other table needs a `course_id`.

Entities live in `backend/src/schemas/` and are exported and listed in `backend/src/schemas/index.ts` (the `entities` array). Shared types go in `shared/src/types/` and are exported from its `index.ts`. Copy `backend/src/routes/students/create.ts` for a create route with Joi and a 409 on a unique violation.

#### What to build

Backend:
1. `CourseEntity` in `backend/src/schemas/courses.ts` (to be created): `id`, `code` (unique, for example `CSE 3100`), `title`. Add the shared `Course` type, and `course_id` on the shared semester type.
2. One migration: create `courses`, insert `CSE 3100`, add `semesters.course_id`, and point every existing semester at it. For the title, ask the instructor in the issue comments; use a placeholder until answered.
3. Admin routes `GET /api/courses` and `POST /api/courses` with `{ code, title }` (Joi, trimmed, 409 `Course code CSE 3100 already exists`). Suggested paths.
4. Semester routes from TERM-02: list accepts `course_id`, create requires it.
5. Two rules from TERM-01 must change, because they break with two courses: unique on `term` and `year` becomes unique on `course_id`, `term`, `year`, and "one active semester" becomes one active semester per course. Update the code and tests. Flag this in the PR.

Frontend:
6. In `Nav.tsx`, when there is more than one course, show a course `Select` (label `Course`) above the semester dropdown from TERM-09. Hide it with one course.
7. Changing the course reloads the semester list and selects that course's active semester. Store the course in `localStorage` like the semester. A stored semester from another course is invalid.
8. The create-semester form on the semesters page sends the selected `course_id`.
9. Suggested: a small "Add course" form (code, title) on the semesters page. The source lists no UI for creating a course, so if you skip it, say in the PR how you created the second course for the screenshot.

#### Edge cases and things to watch

- SQLite cannot change a constraint in place. Changing the unique rule means rebuilding the `semesters` table, and other tables point to it. TypeORM's own query runner handles this when you use its table methods; check it on a copy of real data with foreign keys on. Assumption, verify.
- Per the SQLite docs, adding a column with a foreign key requires a NULL default. Plan the rebuild so `course_id` ends up NOT NULL.
- `down()` restores the old unique rule. If two courses share a term and year it cannot. Throw a clear error instead of deleting rows.
- Where a route defaults to "the active semester" and two courses each have one, pick a rule. Suggested: the course with the lowest id. Write it in the PR.
- Only one class session can be active across the whole system (`findActiveSession` in `backend/src/util/active-session.ts`). Do not change that here. Mention it in the PR if it gets in your way.
- Add the new tables to the cleanup list in `tests/backend/helpers.ts`.

#### How to test

- `npm run typecheck`, `npm test`, `npm run test:e2e`. Follow the definition of done in docs/github-issues.md.
- Migration: run on a database with data, then `npm run migrate:revert`.
- Tests: new `tests/backend/routes/courses.test.ts` (to be created) and updates to the semester tests.
- Manual: create a second course and a Fall semester in each, and switch between them.

#### Acceptance criteria

- [ ] Migration runs and reverts cleanly.
- [ ] Screenshot with two courses.
- [ ] Course dropdown is hidden when there is only one course.

#### Out of scope

- Which instructor may see which course: TERM-16.
- Instructor sign-in: TERM-15.

### TERM-15: Instructor accounts in the database

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: AUTH-04, TERM-14

#### Summary

More than one person can be an instructor. An admin lists instructor email addresses in the portal, and those people sign in with Google and get the `admin` role. The old username and password login stays as a bootstrap account so the first instructor can get in and add the others.

#### Background

Today there is exactly one instructor, whose username and password come from `ADMIN_USERNAME` and `ADMIN_PASSWORD` in the environment. `backend/src/routes/auth/login.ts` checks them and, after AUTH-01, stores `role: 'admin'` in the session. AUTH-04 added Google sign-in: `GET /api/auth/google/callback` verifies the ID token, requires `email_verified`, finds or creates a user by `google_sub` (AUTH-03 `users` table), and treats everyone as a `student`. Read that callback first. Your change is one extra branch in it.

Email matching must be case-insensitive: `Teacher@Example.com` and `teacher@example.com` are the same person.

#### What to build

Backend:
1. `InstructorEntity` in `backend/src/schemas/instructors.ts` (to be created): `id`, `email` (unique, stored lower case), `created_at`. Add the migration and the shared type.
2. Admin routes (`requireAdmin`, Joi, one file per route). Suggested paths: `GET /api/instructors`, `POST /api/instructors` with `{ email }` (400 `email is not valid`, 409 if already listed), `DELETE /api/instructors/:id`.
3. In the Google callback, after `email_verified` passes, look up the lower-cased email in `instructors`. If found, find or create the user with `role: 'admin'` and no `student_id`, and start the session with `role: 'admin'` and that `user_id`. Reuse the callback's session regeneration code, do not copy it. Set the stored role from the table at every sign-in, so adding or removing an email takes effect next time.
4. Leave `login.ts` working unchanged as the bootstrap login. It has `user_id: null`.
5. Suggested: do not apply the AUTH-05 domain restriction to listed instructors, because an admin listed them on purpose. Write the choice in the PR.

Frontend:
6. `frontend/src/pages/InstructorsPage.tsx` (to be created): table of emails, an add form, and a remove button with an in-page `<dialog>` confirmation, like `StudentsPage.tsx`. Add the route in `App.tsx` and a nav link. Show loading, empty, and error states.

#### Edge cases and things to watch

- A removed instructor keeps an existing session until it expires (7 days, `SESSION_MAX_AGE_MS` in `backend/src/app.ts`). Suggested: in `authenticate`, for admin sessions with a `user_id`, check the email is still listed. One query per request is fine at this scale. Deleting their rows from the `auth_sessions` table on removal is also acceptable. Write the choice in the PR.
- Suggested: refuse to remove the last listed instructor, so nobody can lock themselves out if the bootstrap login is later removed.
- Never grant admin from an unverified email. The `email_verified` check must run before the instructor lookup.
- A person who was a student and is later listed becomes admin. Their student link stays untouched.

#### How to test

- `npm run typecheck`, `npm test`, `npm run test:e2e`. Follow the definition of done in docs/github-issues.md.
- New `tests/backend/routes/instructors.test.ts` (to be created). Reuse the helper AUTH-04 added for mocking Google's token endpoint. Cover: a listed email gets `/api/me` role admin, a non-listed email stays student and gets 401 on `/api/instructors`, mixed-case emails, the bootstrap login, and a removed instructor losing access.
- Manual: log in with the bootstrap account, add your own test Google email, sign out, sign in with Google.

#### Acceptance criteria

- [ ] Tests for an allowed instructor, a non-listed email, and the bootstrap login.
- [ ] Removing an instructor takes away admin access (state how, in the PR).

#### Open question for instructor

Should the env-based login be removed once the first instructor exists?

Get this answered in the issue comments before you start that part. Until then, keep the env-based login working exactly as it is. Do not remove it in this PR.

#### Out of scope

- Which courses an instructor can see: TERM-16.
- Changing the student sign-in flow: AUTH-04 to AUTH-06.

### TERM-16: Instructors only see their own courses

- Parent: Semesters, sections, and enrollment
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: TERM-15

#### Summary

An instructor only sees and changes data in the courses they are assigned to. Instructor A cannot read or edit instructor B's students, sessions, exams, or dashboard, even by calling the API directly. This is the security half of multi-course support, so the backend checks matter more than the UI.

#### Background

After TERM-14 and TERM-15 there are several courses and several instructors, but every admin route still only checks `requireAdmin` (`backend/src/middleware/auth.ts`). Hiding a dropdown in the UI protects nothing, because anyone can call `/api/students?semester_id=7` with curl. Each admin route must check on the server.

Ownership flows like this: instructor, course, semester, then the data (students through enrollments, sessions, exams, and so on). A route that takes an id (`/sessions/:id`) must look up that row's semester and course, then check access. A list route must only return rows from allowed courses.

#### What to build

Backend:
1. Add a `course_instructors` entity and migration (Suggested: `course_id`, `instructor_id` from TERM-15, unique on the pair, foreign keys). Because instructors exist today, the migration must link every existing instructor to every existing course, or they lose access on deploy.
2. Add one helper in `backend/src/util/` (to be created, for example `course-access.ts`) that returns the course ids the current user may use, and a check function routes call with a course id. Return 403 with `You are not assigned to this course`.
3. The bootstrap env login has no instructor row. Suggested: it can access all courses, so someone can do first-time setup and e2e tests keep working. Write this in the PR.
4. Apply the check to every admin route group: students, sessions (list, create, get, close, export), exams (create, list, submissions, export), dashboard, semesters, sections, courses, instructors. For list routes with no `semester_id`, the default must come from the instructor's own courses.
5. Admin routes to assign and unassign instructors for a course. Suggested: allowed for instructors of that course and the bootstrap admin. A new course creator is assigned automatically, otherwise they cannot see what they just made.

Frontend:
6. On the instructors page from TERM-15, let the admin assign instructors to courses (a checkbox list per instructor is enough).
7. `GET /api/courses` returns only the signed-in instructor's courses, so the course dropdown from TERM-14 needs no extra logic. Handle zero courses with a clear "No courses assigned" message.

#### Edge cases and things to watch

- Check by looking up the row from the id, never by trusting a `course_id` or `semester_id` sent by the client.
- Students are shared across courses. Suggested: an instructor may edit a student if the student is enrolled in one of their courses.
- A route you forget stays open. In the PR description, list every admin route and how it is guarded. New admin routes from other epics must use the same helper.
- Public student routes (attendance, exam taking) are not part of this.
- Add the new table to the cleanup list in `tests/backend/helpers.ts`.

#### How to test

- `npm run typecheck`, `npm test`, `npm run test:e2e`. Follow the definition of done in docs/github-issues.md.
- New `tests/backend/routes/course-access.test.ts` (to be created). Create two courses with an instructor each, and go through the route groups in a table, in the style of "every students endpoint requires admin" in `tests/backend/routes/students.test.ts`. Expect 403 for A on B's data and success for A on A's data.
- Manual: sign in as two different instructors in two browsers and compare lists.

#### Acceptance criteria

- [ ] Tests show instructor A cannot read or change instructor B's course data through any route group.
- [ ] Existing instructors keep access to existing courses after the migration.
- [ ] The course dropdown only lists the signed-in instructor's courses.

#### Out of scope

- Adding instructors to the system: TERM-15.
- Per-section permissions or teaching assistants.

---

## EPIC: Attendance improvements

Attendance is how the instructor knows who is attending lab sessions, but today it cannot be corrected and nobody is warned when a student falls behind. This epic lets the instructor fix attendance for any student and session, view a single student's history, and see a dashboard card of students below 70%.

The instructor benefits most, because problems are found in the first weeks instead of at the end of the semester. Students benefit from fewer wrong absences. The shared percentage helper from the first issue is also reused by the student-facing pages in other epics.

- ATT-01: Attendance percentage helper
- ATT-03: Per-student attendance history
- ATT-04: Low-attendance alerts on the dashboard
- ATT-02: Instructor can override attendance
- ATT-05: End-to-end test for attendance override

Read docs/github-issues.md before you start any sub-issue. It explains how to pick an issue, branch naming, the definition of done and the database migration rules.

### ATT-01: Attendance percentage helper

- Parent: Attendance improvements
- Labels: `backend`, `easy`
- Size: S (1 point)
- Blocked by: none

#### Summary
Add one small shared function that turns "sessions held" and "sessions attended" into a percentage, and one constant for the low-attendance threshold (70). Several later issues need the same number (My attendance, per-student history, dashboard alerts, at-risk rules). Writing it once, with tests, keeps them consistent.

#### Background
Attendance today is a row in the `attendance` table for every session a student marked. A session is a row in `sessions`. The percentage is simply attended divided by held, times 100.

The dashboard already does this inline in `backend/src/routes/dashboard/get.ts`: `Math.round((sessionsPresent / sessionsTotal) * 100)`, and it returns `0` when no sessions exist. The dashboard page then shows a dash for that case. That is a hint about the one real design decision here: what to return when zero sessions have been held. Returning 0 would make every student look like they are failing before the first class.

Shared code lives in `shared/src/util/` and is exported through `shared/src/util/index.ts`. Do not confuse this with `attendanceMarks` in `shared/src/util/grading.ts`, which converts lateness into marks and is unrelated. Copy the test style from `tests/shared/grading.test.ts`.

#### What to build
Shared:
1. Create `shared/src/util/attendance.ts` (to be created) with a function that takes `held` and `attended` and returns the percentage. Suggested name: `attendancePercent(held: number, attended: number): number | null`.
2. Zero sessions held: Suggested: return `null` ("no data yet"), not 0. Callers decide how to display it. Write this decision in a comment above the function and in the PR description.
3. Rounding: Suggested: round to a whole number with `Math.round`, which matches what the dashboard shows today. State the choice in the PR.
4. Suggested: if `attended` is larger than `held` (bad data), clamp the result to 100.
5. In the same file add `export const LOW_ATTENDANCE_THRESHOLD = 70;`.
6. Export the new file from `shared/src/util/index.ts`.

Tests:
7. Create `tests/shared/attendance.test.ts` (to be created). Cover: zero held, 0 attended, all attended, a ratio that needs rounding (for example 2 of 3 gives 67), a ratio that rounds up and one that rounds down, and the clamp.

#### Edge cases and things to watch
- Divide-by-zero: make sure the zero-held branch comes before the division.
- Rounding edge: 139 of 200 is 69.5%, which `Math.round` turns into 70. Later issues compare the result with `LOW_ATTENDANCE_THRESHOLD`, so document that the comparison uses the rounded value.
- Do not change the dashboard in this issue. Replacing its inline calculation is part of ATT-04.

#### How to test
- `npm run typecheck`
- `npm test` (or just your file: `npx vitest run tests/shared/attendance.test.ts`)
- There is no UI change, so there is nothing to check in the browser.
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Unit tests in `tests/shared/` including zero sessions and rounding.
- [ ] The zero-sessions choice and the rounding choice are written in a comment and in the PR description.

#### Out of scope
- Using the helper in the dashboard, My attendance or student history. Those are ATT-04, AUTH-14 and ATT-03.
- Any threshold other than attendance (exam and checkpoint thresholds are REP-03).

### ATT-02: Instructor can override attendance

- Parent: Attendance improvements
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: TERM-06

#### Summary
Let the instructor change attendance for one student in one session, including sessions from past weeks. A student may forget to mark, mark from a bad connection, or be present while the session was closed. Today the instructor has no way to fix that.

#### Background
`backend/src/schemas/attendance.ts` stores one row per student per session (unique on `session_id` and `student_id`) with only `marked_at`. "Present" means a row exists. "Absent" means no row. Students create rows themselves in `backend/src/routes/attendance/mark.ts`.

A migration is a versioned script that changes the database structure. Read `backend/src/migrations/1796860800000-AddExamStory.ts` for the style (it checks `hasColumn` first and has a `down()`). Tests run the migrations on an in-memory database, so your entity and your migration must agree.

Gap between the plan and the code: the issue says `SessionsPage.tsx` shows who attended. Today it shows only counts (`SessionStats`), and `api.getSession` in `frontend/src/api.ts` exists but no page uses it. There is no session detail view yet, so you create one. Also `GET /api/sessions/:id` returns only roll numbers in `present` and `absent`, which is not enough to build toggles.

Export note: `backend/src/routes/sessions/export.ts` computes marks from `marked_at` compared with the session start (late marking loses marks via `attendanceMarks`).

#### What to build
Backend:
1. Add `source` (`'self'` or `'instructor'`, default `'self'`) and `updated_at` (text) to `AttendanceEntity` and to the `Attendance` type in `shared/src/types/attendance.ts`. Spell out column types like the other entities do.
2. Add one migration (`npm run migrate:create -- src/migrations/AddAttendanceSource`). Existing rows become `source = 'self'`. SQLite refuses `ADD COLUMN` with a non-constant default such as `CURRENT_TIMESTAMP`, so Suggested: add `updated_at` as nullable text, then run `UPDATE attendance SET updated_at = marked_at`. Always set it in code. Write `down()` and test it.
3. Add `backend/src/routes/sessions/override-attendance.ts` (to be created), register it in `backend/src/app.ts`: `PUT /api/sessions/:id/attendance/:studentId`, `requireAdmin`, body `{ present: boolean }` validated with `joi`. Use `toId` from `backend/src/util/id.ts` for both ids.
4. Errors: 404 `Session not found`, 404 `Student not found`, 400 for a bad body, and a rejection when the student is not in the session's section. Suggested: 409 with a message like `This student isn't in this session's section`, matching `mark.ts`. Use the section source the code uses after TERM-06 (enrollment).
5. `present: true` creates the row with `source: 'instructor'`. If the student already marked themselves, change nothing and keep `source: 'self'`. Suggested: set `marked_at` to the session's `started_at` for new instructor rows, so the export gives full marks instead of a late penalty. State this in the PR.
6. `present: false` deletes the row. Both work on open and closed sessions. Suggested response: `{ present: boolean }`.
7. Extend the `GET /api/sessions/:id` response (type `SessionDetail`) with a per-student list: `student_id`, `roll_number`, `name`, `present`, `source`. Keep `present` and `absent` so nothing else breaks.

Frontend:
8. Add `setAttendance(sessionId, studentId, present)` to `api.ts`.
9. On `SessionsPage.tsx` add a "Details" button on each history row that opens the session in a `<dialog className="modal">` (pattern in `StudentsPage.tsx`). List every enrolled student with a present/absent toggle that has an accessible label. Show a "Changed by instructor" marker on rows with `source = 'instructor'`. Show loading, error and saving states, and disable the toggle while saving.

#### Edge cases and things to watch
- Migration on a database that already has attendance rows.
- A student self-marking at the same moment: insert with ignore-on-conflict like `mark.ts` does, so the unique key cannot cause a 500.
- Deleting a self-marked row leaves no trace. An audit log is out of scope.
- The dashboard counts attendance rows, so overrides show up there automatically.

#### How to test
- `npm run migrate:run`, then `npm run migrate:revert`, on a copy of a database that has attendance rows.
- `npm run typecheck`, `npm test`, `npm run test:e2e`
- Add tests to `tests/backend/routes/attendance.test.ts` and `tests/backend/routes/sessions.test.ts`.
- Manual: log in as instructor, close a session, open Details, toggle a student, reload and check it stuck. Or with curl: log in at `http://localhost:4000/api/login` with `-c cookies.txt`, then `PUT` to the new path with `-b cookies.txt`.
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Tests for both directions, a past session, and a student not in that section (rejected).
- [ ] Screenshot in the PR.
- [ ] The migration runs on a database with existing rows, and `npm run migrate:revert` undoes it.

#### Out of scope
- Blocking edits on archived semesters (TERM-13).
- Low-attendance alerts (ATT-04) and the end-to-end test (ATT-05).

### ATT-03: Per-student attendance history

- Parent: Attendance improvements
- Labels: `backend`, `frontend`, `medium`
- Size: M (2 points)
- Blocked by: ATT-01

#### Summary
Let the instructor click a student and see every session with present or absent, plus the overall percentage. Today the instructor can only see attendance one session at a time, so finding why one student is low means opening many sessions.

#### Background
Attendance is a row in `attendance` for each session a student marked. Sessions belong to a section (`sessions.section`) and a student has one section (`students.section`). A student's history is therefore: every session in their section, each with present if a matching attendance row exists.

Use the percentage helper from ATT-01 in `shared/src/util/`, so the number matches the dashboard and the student view. Copy the route pattern from `backend/src/routes/students/update.ts` (admin only, `toId`, 404 when missing) and the dialog pattern from `frontend/src/pages/StudentsPage.tsx`.

#### What to build
Backend:
1. Create `backend/src/routes/students/attendance.ts` (to be created) and register it in `backend/src/app.ts`: `GET /api/students/:id/attendance`, `requireAdmin`.
2. 404 `Student not found` for an unknown or non-numeric id (use `toId`).
3. Count only closed sessions of the student's section. Suggested: this matches how ATT-04 and AUTH-14 count, and an active session should not lower anyone's percentage yet. Call `closeExpiredSessions` first (see `sessions/get.ts`) so timed sessions are closed.
4. Add a shared response type, for example `StudentAttendance`. Suggested shape: `{ student: { id, roll_number, name, section }, sessions: [{ session_id, name, started_at, present, marked_at }], sessions_held, sessions_attended, percentage }`, newest session first. `percentage` is whatever the ATT-01 helper returns (it may be `null` with zero sessions).

Frontend:
5. Add the call to `frontend/src/api.ts`.
6. On `StudentsPage.tsx` add a "History" button in each roster row that opens a dialog with the percentage at the top and a table of date, session name and present/absent.
7. Show loading, error, and an empty state such as "No closed sessions yet for this section." For a `null` percentage show a dash.

#### Edge cases and things to watch
- Student with no sessions: percentage is `null`, not an error.
- Sessions from other sections must not appear.
- Session `name` can be `null`. Show the date only in that case.
- Timestamps are UTC text (`YYYY-MM-DD HH:MM:SS`). Reuse `parseUtc` from `frontend/src/components/SessionStats.tsx` to display them.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`
- Add tests to `tests/backend/routes/students.test.ts`: non-admin gets 401, unknown id gets 404, mixed present/absent, active session excluded, other section excluded, zero sessions.
- Manual: close two sessions, mark one student in one of them, open that student's History and check 1 of 2 and 50%.
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Backend tests and a screenshot.
- [ ] The percentage comes from the ATT-01 helper, not a second copy of the formula.

#### Out of scope
- Instructor edits to attendance (ATT-02).
- The student's own view (AUTH-14).

### ATT-04: Low-attendance alerts on the dashboard

- Parent: Attendance improvements
- Labels: `backend`, `frontend`, `medium`
- Size: M (2 points)
- Blocked by: ATT-01

#### Summary
Show the instructor a card on the dashboard listing students whose attendance is below 70%, lowest first. This is how the instructor spots students who need a conversation early in the semester.

#### Background
`backend/src/routes/dashboard/get.ts` builds one row per student (`DashboardRow` in `shared/src/types/dashboard.ts`) and returns the array as `data`. `frontend/src/pages/DashboardPage.tsx` renders it and has a section filter that calls `api.getDashboard(section)`.

Two details matter. First, the existing counts include every session, even one still running, and count every attendance row. For this issue count closed sessions only: the session counts and the attended counts both need `sessions.status = 'closed'`. If you reuse the existing grouped queries unchanged, a running session will push everyone down. Second, the response today is a bare array, so adding `low_attendance` next to it means changing the shape of `data`.

Use the helper and `LOW_ATTENDANCE_THRESHOLD` from ATT-01.

#### What to build
Shared and backend:
1. Add `LowAttendanceRow` (`student_id`, `roll_number`, `name`, `section`, `percentage`) to `shared/src/types/dashboard.ts`.
2. Suggested: change the response to `{ rows: DashboardRow[], low_attendance: LowAttendanceRow[] }`. Update `api.getDashboard`, `DashboardPage.tsx` and `tests/backend/routes/dashboard.test.ts` in the same PR, and check that `tests/e2e/dashboard.spec.ts` still passes. State this choice in the PR.
3. A student is listed when the helper's percentage is below `LOW_ATTENDANCE_THRESHOLD`. A `null` percentage (no closed sessions) is never listed. Exactly 70 is not listed.
4. Sort by percentage ascending, then roll number so the order is stable.
5. Suggested: honour the existing `section` query parameter, so the page's section filter also filters the card.
6. Leave the `attendance_pct` column of the main table as it is.

Frontend:
7. Add a card to `DashboardPage.tsx`: roll, name, section, percentage. Empty state text: no students are below 70% (build it from the constant). Keep the existing error handling.

#### Edge cases and things to watch
- Compare the helper's rounded value, so what the instructor sees ("70%") matches who is flagged.
- The card and the main table can disagree while a session is running, because the table still counts it. That is expected, mention it in the PR.
- Section with students but no closed sessions: empty card, no error.
- Query count: use grouped queries, not one query per student.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`
- Update and extend `tests/backend/routes/dashboard.test.ts`: a student at exactly 70% (7 of 10, not listed), a student at 69% (listed), an active session ignored, section filter, empty result.
- Suggested for the 69% case: 9 of 13 closed sessions is 69.2% and rounds to 69, in a different section from the 7 of 10 student.
- Manual: close sessions, leave one student mostly absent, open the dashboard and check the card.
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Tests for a student at exactly 70% (not included) and one at 69% (included).
- [ ] Empty state says no students are below 70%.
- [ ] Every caller of the old dashboard response shape is updated.

#### Out of scope
- Exam and checkpoint risk rules (REP-03, REP-04).
- Changing how the main table counts attendance.

### ATT-05: End-to-end test for attendance override

- Parent: Attendance improvements
- Labels: `test`, `easy`
- Size: S (1 point)
- Blocked by: ATT-02, ATT-04

#### Summary
Add one end-to-end test that proves the instructor override and the dashboard alert work together in a real browser. When the instructor marks an absent student present in a closed session, the student should disappear from the low-attendance card.

#### Background
End-to-end tests use Playwright in `tests/e2e/`. They start the real backend and frontend against a fresh database (`tests/e2e/reset-db.ts`) and share that database across all spec files in a run. The admin is already logged in through `global-setup.ts`.

Helpers in `tests/e2e/helpers.ts` do the setup through the API: `seedStudent`, `startSession`, `closeActiveSessions`, `markAttendance` and `selectOption` (the app uses a custom dropdown, not a native select). Each spec uses its own section and roll numbers to avoid clashing. `sessions-attendance.spec.ts` uses section B1 with 2001 and 2002.

Warning: `tests/e2e/sessions-attendance.spec.ts` currently looks for text such as `Present: 2001` and `Absent: 2002`, but no page renders that text. Run the spec before you change anything. If those checks already fail, fix them as part of this issue or tell the instructor in the issue comments.

#### What to build
1. Run `npm run test:e2e` first and note which tests already pass.
2. In `tests/e2e/sessions-attendance.spec.ts` add one test for this flow. Suggested: use fresh fake students in a section no other spec uses, for example roll `2101` in section `A2` (check with `grep -rn A2 tests/e2e` that no other spec uses it), so counts are exact.
3. Setup through helpers: seed the student, start a session for that section and close it with no attendance. The student now has 0 of 1 sessions.
4. Open `/dashboard`, pick the section with `selectOption`, and assert the student appears in the low-attendance card.
5. Open `/sessions`, open the closed session's details (ATT-02), toggle the student to present.
6. Return to `/dashboard`, pick the section again and assert the student is no longer in the card.

#### Edge cases and things to watch
- Other specs create sessions in other sections. Always filter the dashboard by your section.
- Use explicit assertions (`expect(...).toBeVisible()`, `toHaveCount(0)`) instead of fixed sleeps.
- Do not rely on the 5 second polling on the sessions page. Reload instead.
- Use fake names only.

#### How to test
- `npm run test:e2e`
- Run only this file while writing it: `npx playwright test --config tests/e2e/playwright.config.ts tests/e2e/sessions-attendance.spec.ts`
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Passes with `npm run test:e2e`.

#### Out of scope
- Changing any app code. If the test finds a bug, report it on ATT-02 or ATT-04.
- Student sign-in flows (AUTH-17).

---

## EPIC: Exams and assessments

Exams are how the course checks understanding, but today an exam cannot be changed after it is created, every question is single-answer text, and the instructor cannot tell which questions were bad. This epic lets the instructor fix exams after publishing, use more question types, shuffle questions and options per student, and review how each question performed.

The instructor benefits from fewer mistakes and better exam quality. Students benefit from clearer questions, code shown properly, and a fairer exam room. Several issues touch the same exam files, so talk to the other owners in the issue comments.

- EXAM-01: Edit an exam
- EXAM-03: Question types in the data model
- EXAM-06: Code snippets in questions and options
- EXAM-09: Item analysis
- EXAM-02: Fix answers after start with regrading
- EXAM-04: Multiple-answer questions
- EXAM-05: Short text questions
- EXAM-07: Shuffle questions per student
- EXAM-08: Shuffle options per student
- EXAM-10: End-to-end test for question types

Read docs/github-issues.md before you start any sub-issue. It explains how to pick an issue, branch naming, the definition of done and the database migration rules.

### EXAM-01: Edit an exam

- Parent: Exams and assessments
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: none

#### Summary
Let the instructor edit an exam after creating it, including after students can already see it. A typo in a question should not mean deleting the exam and losing the shared link. Once the exam has started, only wording may change so existing scores stay correct.

#### Background
`backend/src/routes/exams/create.ts` validates the body with a `joi` schema (`bodySchema`, not exported) and stores questions as JSON text in `exams.questions`. Students' answers are stored in `exam_submissions.answers` as a list of option indexes by question position. That is why answers, marks and the number of questions must not change after students have answered: the same index would suddenly mean something else.

"Started" means the exam window has opened. `backend/src/util/exam-timer.ts` has `notOpenYet(starts_at)`. An exam with `starts_at = null` (created before windows existed) counts as started.

Two gaps between the plan and the code:
- There is no admin way to read one exam with its answers. `GET /api/exams` returns a list without questions, and `GET /api/exams/:token` is public and hides answers. A new route `GET /api/exams/:id` would clash with the public one, so Suggested: `GET /api/exams/:id/detail` (admin only, returns the shared `Exam` type).
- The "builder" is the create form in `frontend/src/pages/ExamsPage.tsx`, where questions are typed as a JSON array into a textarea. A textarea cannot disable only some fields. Suggested: replace the JSON textarea with a small form-based question editor (question text, options, correct option, marks), used for both create and edit. Later issues (EXAM-03 to EXAM-08) build on it. Tell the others in the issue comments when you start.

#### What to build
Backend:
1. Move the schema to a shared file, for example `backend/src/routes/exams/schema.ts` (to be created), and import it from create and edit.
2. Add `backend/src/routes/exams/update.ts` (to be created), registered in `backend/src/app.ts`: `PUT /api/exams/:id`, `requireAdmin`, same body as create, validated with `convert: false`. 404 `Exam not found` (use `toId`). Keep the `ends_at must be after starts_at` check and the blank-story-to-null rule from create.
3. Before the exam starts, everything can change. Do not change `share_token`, even if the title changes: the link is already shared.
4. After it starts, allow only `title`, `story`, question text and option text. Reject changes to answers, marks, the number of questions, `starts_at` and `ends_at`. Suggested: also lock the number of options per question, and reject with 409 and a clear message. Put the comparison in a small pure function so EXAM-02 can relax it.
5. Success response: 200 with `{ id, title, share_token }`.
6. Add `GET /api/exams/:id/detail` as described above.

Frontend:
7. Add `getExam` and `updateExam` to `api.ts`.
8. On `ExamsPage.tsx` add an "Edit" button per exam that opens the form with the exam loaded. After start, disable the locked fields and show a short explanation. Show errors from the server.
9. Update `tests/e2e/exams.spec.ts`, which currently fills the JSON textarea.

#### Edge cases and things to watch
- Students who already loaded the exam keep the old text until they reload.
- Questions are matched by position, so compare index by index.
- Old exams with null times count as started.
- Only admins may edit, and the public token route must still never return answers.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`
- Add tests to `tests/backend/routes/exams.test.ts`: edit before start (change an answer), text edit after start, rejected answer change, rejected marks or question-count change, 404, 401 for non-admin, unchanged `share_token`. Use a future window for "before start" (see `openWindow()` in that file).
- Manual: create an exam opening in the future and edit anything. Then create an open exam and confirm the answer fields are disabled.
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Tests for edits before start, a text edit after start, and a rejected answer change after start.
- [ ] Screenshot in the PR.

#### Out of scope
- Changing answers or marks after start with regrading (EXAM-02).
- New question types (EXAM-03 to EXAM-05).

### EXAM-02: Fix answers after start with regrading

- Parent: Exams and assessments
- Labels: `backend`, `frontend`, `medium`
- Size: M (2 points)
- Blocked by: EXAM-01

#### Summary
Let the instructor correct a wrong answer key or marks after students have submitted. All existing scores are recalculated at once, so nobody keeps a wrong score. Questions can still not be added or removed.

#### Background
EXAM-01 added `PUT /api/exams/:id`, which after the start only accepts text changes. This issue relaxes the rule for `answer` and `marks`.

A database transaction groups several writes so that either all happen or none do. Without it, a failure halfway could leave half the submissions on the old score. In TypeORM use `db.transaction(async (manager) => { ... })`.

Scores live in `exam_submissions.score`, and the raw answers in `exam_submissions.answers` (JSON text). Grading is `gradeSubmission` in `shared/src/util/grading.ts`. The dashboard and the Excel export read the exam's questions on every request, so they follow the new marks automatically.

#### What to build
Backend:
1. In the edit route from EXAM-01, after start, allow changes to each question's `answer` and `marks`. Keep rejecting a different number of questions. Suggested: keep the number of options per question locked as well.
2. In one transaction: save the exam, then for every submission of that exam parse `answers`, call `gradeSubmission` with the new questions and write the new `score`.
3. Suggested: only regrade when an answer or a marks value actually changed.
4. Suggested: return the number of regraded submissions, for example `{ id, title, share_token, regraded }`.

Frontend:
5. In the edit form, unlock the answer and marks fields after start.
6. Before saving a change to answers or marks, show an in-page confirmation that says the submissions will be regraded and how many. The count is `submission_count` from `GET /api/exams`.

#### Edge cases and things to watch
- Scores are `real` numbers and marks can be fractions, so compare in tests with care (use `toBeCloseTo` if needed).
- Do not recompute from the stored score. Always grade from the stored answers.
- A student who submits during the save is graded against whichever key was current when they submitted. A transaction around the save keeps this safe enough for this course.
- Zero submissions: nothing to regrade, no confirmation text about regrading needed.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`
- Add to `tests/backend/routes/exams.test.ts`: insert an exam and submissions, change the correct answer of one question, check every score. Also a marks change, and a rejected question-count change.
- Manual: submit as two students, change the key, check the submissions page shows new marks.
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Test: change the correct answer of one question and confirm scores update.

#### Out of scope
- Adding or removing questions after start (see below).
- Partial credit (EXAM-04).

#### Open question for instructor
Open question for instructor: confirm that adding or removing questions after start should stay blocked.

Get this answered in the issue comments before you start that part. Until then keep the number of questions locked.

### EXAM-03: Question types in the data model

- Parent: Exams and assessments
- Labels: `backend`, `frontend`, `medium`
- Size: M (2 points)
- Blocked by: none

#### Summary
Prepare the exam data model for more than one kind of question. Nothing changes for users. Every question gets a `type`, currently always `'single'`, and old exams without a type keep working exactly as before.

#### Background
A TypeScript union type lists the allowed shapes of a value, for example `type Question = SingleQuestion | MultipleQuestion`. Later issues (EXAM-04, EXAM-05) add members. Doing the type work first avoids two students changing the same lines at once.

Today `Question` in `shared/src/types/exam.ts` has `question`, `options`, `answer` and `marks`. Questions are stored as JSON text in `exams.questions`, so old rows have no `type`. They are read in four places: `backend/src/routes/exams/get-public.ts`, `submit.ts`, `export.ts` and `backend/src/routes/dashboard/get.ts`. `PublicQuestion` is `Omit<Question, 'answer'>`.

#### What to build
Shared:
1. Add `type: 'single'` to the question shape and write `Question` as a union (with one member for now).
2. Add a small function that reads stored question JSON and fills in `type: 'single'` where missing, for example `parseQuestions(json: string): Question[]` in `shared/src/util/questions.ts` (to be created). Do not rewrite old rows in the database.
3. Note for later: `Omit` does not distribute over a union, so `PublicQuestion` will need a distributive form once there are two members. Do it now if you can.

Backend:
4. Use the new parse function in the four read places above.
5. In the `joi` question schema in `backend/src/routes/exams/create.ts`, accept an optional `type` that must be `'single'`.
6. Suggested: when `type` is missing, the backend sets `'single'` before saving, so every new question is stored with a type even when it comes from the API. The existing test `creates an exam and returns a share token` compares the stored questions with the input, so update it.
7. Suggested: return `type` in `get-public.ts` so the exam page can use it later.

Frontend:
8. Make sure whatever creates questions (the form on `ExamsPage.tsx`) sends `type: 'single'`. There must be no visible change.

#### Edge cases and things to watch
- An old row must grade the same score as before. Test with a row inserted directly with `insertRow` and no `type`.
- Do not assume `type` exists anywhere you read stored questions.
- Keep the answer key out of the public response.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`
- Add to `tests/backend/routes/exams.test.ts`: an old exam without `type` loads via `GET /api/exams/:token` and a submission grades the same. Add a shared unit test for the parse function in `tests/shared/`.
- Manual: open an exam created before your change and submit it.
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Old exams load and grade exactly as before. Test this.

#### Out of scope
- The `multiple` type (EXAM-04) and `short` type (EXAM-05).
- Any visible change to the builder or exam page.

### EXAM-04: Multiple-answer questions

- Parent: Exams and assessments
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: EXAM-03

#### Summary
Add questions where more than one option is correct ("select all that apply"). A student gets the marks only if they pick exactly the right set.

#### Background
After EXAM-03, `Question` is a union with a `type`. A single-answer question has `answer: number` (an index into `options`). A multiple-answer question needs `answers: number[]`.

Grading is `gradeSubmission` in `shared/src/util/grading.ts`. It compares each submitted answer with the key and gives the question's marks or nothing. Students submit `answers`, an array with one entry per question, validated in `backend/src/routes/exams/submit.ts`. Today each entry is `number | null`. Answers are stored as JSON in `exam_submissions.answers`.

EXAM-05 changes the same files (the union, `grading.ts`, the `joi` schemas, `ExamPage.tsx`). Expect merge conflicts: rebase often and agree on order in the issue comments. The builder is the form on `ExamsPage.tsx`. If no form-based question editor has been merged (see EXAM-01), ask in the comments before you build the type selector.

#### What to build
Shared:
1. Add `MultipleQuestion` with `type: 'multiple'` and `answers: number[]`.
2. In `grading.ts`, full marks only when the selected set equals the correct set. Order does not matter and duplicates in the submitted list are ignored.
3. Allow a submitted entry to be a list of indexes: update `SubmitExamInput` in `shared/src/types/exam.ts`.
4. Wrong shapes must score 0, not throw (for example a plain number for a multiple question).

Backend:
5. Validate by type in create, edit and submit. For `multiple`: `answers` has at least one entry, indexes are unique integers inside `options`. For submit: entries may be a number, a list of integers, or `null`.
6. `get-public.ts` must never return `answer` or `answers`.

Frontend:
7. Builder: choose the type and tick several correct options.
8. Exam page (`ExamPage.tsx`): checkboxes for `multiple`, with the text "Select all that apply". Update the answers state and the `localStorage` cache, which currently assume a number per question. Suggested: send `null` when nothing is ticked.

#### Edge cases and things to watch
- No partial credit unless the instructor answers the question below.
- Answers cached in `localStorage` from before the change must not crash the page.
- Update the comment on `ExamSubmissionEntity.answers` (it says `number[]`).

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`
- Add unit tests in `tests/shared/grading.test.ts`: exact match, missing one, one extra, none selected, and a wrong shape.
- Add backend tests in `tests/backend/routes/exams.test.ts`: create and edit with `multiple`, invalid `answers`, submit and score, and no key in the public response.
- Manual: build a two-answer question, take the exam, tick one and then both.
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Unit tests: exact match, missing one, one extra, none selected.
- [ ] Screenshots of builder and exam page.

#### Out of scope
- Short text questions (EXAM-05).
- Shuffling options for this type (EXAM-08).

#### Open question for instructor
Open question for instructor: is partial credit wanted? Default is all or nothing.

Get this answered in the issue comments before you start grading. Until then implement all or nothing.

### EXAM-05: Short text questions

- Parent: Exams and assessments
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: EXAM-03

#### Summary
Add questions where the student types a short answer, graded automatically against one or more accepted answers. Capitalisation and surrounding spaces do not matter.

#### Background
After EXAM-03, `Question` is a union with a `type`. A `short` question has no `options`, so code that reads `q.options` (for example `get-public.ts` and the `.map` over options in `frontend/src/pages/ExamPage.tsx`) must check the type first. TypeScript will help once the union is in place.

Students submit `answers` in `backend/src/routes/exams/submit.ts`. Today each entry is a number or `null`; this issue adds strings. Grading is `gradeSubmission` in `shared/src/util/grading.ts`.

EXAM-04 edits the same files. Expect merge conflicts, rebase often and coordinate in the issue comments. The builder is the form on `ExamsPage.tsx`. If no form-based question editor exists yet (see EXAM-01), ask in the comments before building one.

#### What to build
Shared:
1. Add `ShortQuestion` with `type: 'short'`, `question`, `marks` and `accepted: string[]`.
2. Grade by comparing the trimmed, lower-cased answer with each trimmed, lower-cased accepted value. An empty answer never matches.
3. Allow a string entry in `SubmitExamInput`.
4. A wrong shape (for example a number) scores 0 and must not throw.

Backend:
5. Validate on create and edit: `accepted` has at least one entry, and each entry is non-empty after trimming. Suggested: also limit each accepted value to 200 characters.
6. Validate on submit: reject any answer string longer than 200 characters with a 400 and a clear message. Check the raw string.
7. `get-public.ts` must not return `accepted`, and must not read `options` for this type.

Frontend:
8. Builder: choose the type and enter one or more accepted answers (add and remove rows).
9. Exam page: a single-line text input with `maxLength={200}`. Keep the answer in the `localStorage` cache like the other types.

#### Edge cases and things to watch
- Trimming only removes spaces at the ends. Do not collapse spaces inside the text unless you decide to, and then say so in the PR.
- Always render student text as plain text (React does this by default). Never use `dangerouslySetInnerHTML`.
- If anyone later exports the text answers, cells that start with `=`, `+`, `-` or `@` need escaping (see REP-06). This issue does not export them.
- Stored answers are no longer all numbers. Update the comment on `ExamSubmissionEntity.answers`.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`
- Add unit tests in `tests/shared/grading.test.ts`: different case, leading and trailing spaces, an empty answer, a second accepted answer, a wrong shape.
- Add backend tests in `tests/backend/routes/exams.test.ts`: create and edit, 201 characters rejected, 200 accepted, key not in public response.
- Manual: build a question accepting `docker` and `Docker Engine`, type ` DOCKER `, submit and check the score.
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Unit tests for case, extra spaces, and an empty answer.
- [ ] Screenshots of builder and exam page.
- [ ] Answers longer than 200 characters are rejected by the backend.

#### Out of scope
- Multiple-answer questions (EXAM-04).
- Manual grading or code answers (see the open question in EXAM-06).

### EXAM-06: Code snippets in questions and options

- Parent: Exams and assessments
- Labels: `frontend`, `medium`
- Size: M (2 points)
- Blocked by: none

#### Summary
Show questions and options as markdown so instructors can include code blocks that keep their spacing and appear in a monospace font. Questions about PHP, JavaScript or Docker files are hard to read as plain text.

#### Background
Markdown is plain text with simple formatting marks. A fenced code block starts and ends with three backticks, and an optional language name after the first three.

`react-markdown` is already installed (`frontend/package.json`) and used for the exam story in `frontend/src/pages/ExamPage.tsx`: `<Markdown>{exam.story}</Markdown>` inside `<aside className="exam-story">`. By default it does not render raw HTML and it blocks unsafe link addresses such as `javascript:`. That is the behaviour to keep. There is already CSS for `.exam-story pre` in `frontend/src/styles.css`, but nothing for code in `.question` or `.option`.

Today questions render as `<p>` text and each option sits in a `<label className="option">` beside a radio input. Markdown wraps plain text in its own paragraph, which will look wrong inside a label.

#### What to build
1. In `ExamPage.tsx`, render `q.question` and each option with `react-markdown`.
2. For options, keep text inline next to the radio. Suggested: use the `components` prop to render `p` as a `span`, so nothing changes for plain text.
3. Add CSS so `pre` and `code` in questions and options use a monospace font, keep whitespace and scroll horizontally on small screens. Reuse existing colour variables.
4. Builder preview: the exam form on `ExamsPage.tsx` shows a live preview of each question and option as the instructor types. Suggested: if questions are still entered as a JSON textarea, parse the JSON on every change (ignore parse errors) and render a preview list below it. If a form-based editor exists, put the preview next to the fields.
5. Do not add a dependency. Syntax highlighting is not required.

#### Edge cases and things to watch
- Do not enable raw HTML: no `rehype-raw`, no `dangerouslySetInnerHTML`.
- Plain-text questions and options must look the same as before.
- Markdown inside a `<label>` must not make the whole block clickable in a confusing way. Check by clicking the code.
- Long lines of code must not break the page layout on a phone.
- Test with text like `<img src=x onerror=alert(1)>`. It must appear as literal text.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`
- Add a Playwright check in `tests/e2e/exams.spec.ts`: create an exam whose question contains a fenced block, open it as a student and assert that a `pre code` element is visible and that an HTML tag in the text is shown literally.
- Manual: create a question with a PHP block and a JavaScript block and check spacing in the preview and on the exam page.
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] A question with a PHP or JavaScript block renders correctly. Screenshot in the PR.
- [ ] No raw HTML is rendered from markdown (keep the safe default).

#### Out of scope
- Students writing code as an answer (see below).
- Story rendering changes.

#### Open question for instructor
Open question for instructor: does "code snippets" mean only showing code inside questions (this issue), or also students writing code as an answer? Writing code would need manual grading and would be a separate issue.

Get this answered in the issue comments before you start. This issue covers only showing code inside questions.

### EXAM-07: Shuffle questions per student

- Parent: Exams and assessments
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: AUTH-13

#### Summary
Optionally show each student the questions in a different order, so neighbours cannot copy by question number. The order is fixed per student, so reloading the page does not reshuffle. Scores and stored answers stay in the original order.

#### Background
Shuffling must be repeatable: `Math.random()` would give a new order on every reload, and the server would not know what the student saw. The fix is a seeded shuffle. A seed is a value (here, exam id plus student id) that always produces the same pseudo-random sequence. This is for fairness, not security.

Today `GET /api/exams/:token` in `backend/src/routes/exams/get-public.ts` is public and returns questions in stored order. After AUTH-13 the server knows the signed-in student from the session (`req.user.student_id`). Students submit `answers[i]` for question position `i`, and `submit.ts` grades with `gradeSubmission` against the stored order. The exam page caches answers in `localStorage` by position.

New columns are added by migration. Read `backend/src/migrations/1796860800000-AddExamStory.ts`. Exams are listed by `backend/src/routes/exams/list.ts` with raw selects, so a new boolean comes back as 0 or 1.

#### What to build
Shared:
1. Add `shuffle.ts` in `shared/src/util/` (to be created): a function that returns a permutation of `0..n-1` from a string seed. Suggested: hash the seed to a number and use a small seeded generator with a Fisher-Yates shuffle. Seed: `${examId}:${studentId}`.

Backend:
2. Add `shuffle_questions` (boolean, default false) to `ExamEntity` with one migration (`ALTER TABLE ... ADD COLUMN ... boolean NOT NULL DEFAULT 0`, with `down()`).
3. Accept it in create and edit (`joi` boolean, no coercion). Because EXAM-01 allows only text edits after start, changing this flag after start must be rejected too.
4. `GET /api/exams/:token`: when the flag is on and the request has a linked student, return the questions in that student's order. Without a student, Suggested: return the original order. Write your choice in the PR.
5. `POST /api/exams/:token/submit`: compute the same permutation, map each submitted answer back to the original question index, then grade and store in original order.
6. Add `shuffle_questions` to `ExamListItem` (convert 0 or 1 to boolean).

Frontend:
7. A checkbox in the builder and a "Questions shuffled" label in the exams list (the `chip` class exists).

#### Edge cases and things to watch
- The permutation must use the original question indexes, never the shuffled position.
- Answers array of the wrong length must not crash the mapping.
- Exams with the flag off behave exactly as before.
- Never include the answer key in the shuffled response.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`
- Add `tests/shared/shuffle.test.ts`: same seed gives the same order, two different seeds give different orders for 10 items, the result is a valid permutation.
- Add to `tests/backend/routes/exams.test.ts`: a student who answers everything correctly in shuffled order gets full marks. Use the test-only sign-in from AUTH-11.
- Manual: turn the flag on, open the exam as two students and compare, then reload.
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Unit test: same seed gives the same order, different seeds give different orders for a 10-question exam.
- [ ] Test: a student who answers everything correctly in shuffled order gets full marks.

#### Out of scope
- Shuffling options inside a question (EXAM-08).

### EXAM-08: Shuffle options per student

- Parent: Exams and assessments
- Labels: `backend`, `frontend`, `medium`
- Size: M (2 points)
- Blocked by: EXAM-07

#### Summary
Optionally shuffle the answer options inside each question, differently for each student. This works like EXAM-07 but one level down.

#### Background
EXAM-07 added a seeded shuffle helper in `shared/src/util/`, a `shuffle_questions` flag, and the pattern: the server sends a permuted order, and on submit maps answers back to the original order before grading and storing.

For options, the student sees options in a different order, so the index they pick is a position in the shuffled list. Original index is `permutation[picked]`.

Question types now differ. A single question has `answer: number`. A multiple question (EXAM-04, if merged) has `answers: number[]` and the submitted entry is a list. A short question (EXAM-05, if merged) has no options at all. Check `shared/src/types/exam.ts` for what exists when you start.

#### What to build
Shared and backend:
1. Add `shuffle_options` (boolean, default false) to exams with one migration. Accept it in create and edit. Reject changes after the exam has started, as for `shuffle_questions`.
2. Reuse the helper from EXAM-07. Suggested seed per question: `${examId}:${studentId}:${originalQuestionIndex}`, so each question gets its own order. Use the original question index even when questions are also shuffled.
3. `GET /api/exams/:token` returns each question's options in the student's order when the flag is on.
4. On submit, map picked indexes back to the original option indexes before grading. Do this for single answers and for lists. Suggested: an out-of-range index maps to unanswered (`null`).
5. Add `shuffle_options` to `ExamListItem`.

Frontend:
6. Add a checkbox in the builder and show the setting in the exams list.

#### Edge cases and things to watch
- Both flags on at once: the question order and the option order must still map back correctly.
- Short questions have no options. Skip them.
- Stored answers stay in the original option order, so EXAM-09 counts and regrading in EXAM-02 stay correct.
- A hand-written helper such as `unshuffleAnswers(questions, answers, seedParts)` in shared makes this easy to unit test.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`
- Add to `tests/backend/routes/exams.test.ts`: a student who picks every correct option in shuffled order gets full marks, with the flag alone and with both flags on. Add one for a multiple question if that type exists.
- Manual: turn it on, open the exam as two students, compare option order, submit and check the score.
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Test: a student who picks every correct option in shuffled order gets full marks.
- [ ] Works for every question type that exists when you start.

#### Out of scope
- Question order shuffling (EXAM-07).

### EXAM-09: Item analysis

- Parent: Exams and assessments
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: none

#### Summary
Show the instructor, for each question of an exam, how many students answered it, what percent got it right, and how many chose each option. Questions that almost everyone gets wrong or right are flagged. This helps find bad questions or topics that were not understood.

#### Background
Item analysis is a standard way to review a test. A question with a very low correct rate may be wrong, unclear or too hard. A very high rate means it tells you little.

Data comes from `exam_submissions`. `answers` is JSON text holding one entry per question (an option index or `null`). The submit route only checks that entries are integers, so stored values can be out of range or missing. Treat those as no answer. The correct answer comes from the exam's own `questions` JSON. Reuse `gradeSubmission` from `shared/src/util/grading.ts` on one question at a time so every question type is judged by the same code.

Copy the admin route pattern from `backend/src/routes/exams/submissions.ts`. Copy the page pattern from `frontend/src/pages/ExamSubmissionsPage.tsx`.

#### What to build
Backend:
1. Create `backend/src/routes/exams/analysis.ts` (to be created), register it in `backend/src/app.ts`: `GET /api/exams/:id/analysis`, `requireAdmin`, 404 `Exam not found` (use `toId`).
2. Shared type `ExamAnalysis` in `shared/src/types/exam.ts`. Suggested shape: `{ submission_count, questions: [{ index, question, marks, answered, correct, percent_correct, option_counts, correct_options }] }`.
3. `answered`: submissions with a usable answer for that question. `correct`: submissions that earned the marks. Suggested: `percent_correct` = `correct` divided by `submission_count` (unanswered counts as wrong), rounded to one decimal, and `null` when there are no submissions. Write the definition in the PR.
4. `option_counts[i]`: how many students picked option `i`. Ignore `null` and out-of-range values. For types without options use an empty list.
5. Load all submissions of the exam in one query and count in memory.

Frontend:
6. Add `getExamAnalysis` to `api.ts` and a page `frontend/src/pages/ExamAnalysisPage.tsx` (to be created) at `/exams/:id/analysis`, registered in `App.tsx` the same way as the submissions page.
7. On `ExamSubmissionsPage.tsx` add a link "Item analysis".
8. One table row per question: number, question text (plain text), answered, percent correct, option counts. Mark the correct option.
9. Highlight rows below 30% or above 95% correct (strictly fewer than 30, strictly more than 95). Also write a text label ("Too hard" or "Too easy") so colour is not the only signal. Keep 30 and 95 as named constants.
10. Loading, error, and an empty state ("No submissions yet.").

#### Edge cases and things to watch
- Zero submissions must not divide by zero.
- Compare the rounded `percent_correct` that you display.
- Admin only: this response contains the answer key.
- Answers array shorter than the question list.
- Do not render question text as HTML.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`
- Add tests to `tests/backend/routes/exams.test.ts`: insert a small exam and 4 or 5 fake submissions with `insertRow` on `ExamSubmissionEntity`, with numbers you worked out by hand. Include a `null`, an out-of-range index, no submissions, 401 and 404.
- Manual: submit a few answers as different students, open the analysis page and compare with your own count.
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Tests with a small set of fake submissions and hand-checked numbers.
- [ ] Screenshot in the PR.
- [ ] A text label accompanies the highlight.

#### Out of scope
- Charts or per-student breakdown.
- Changing grading or editing questions (EXAM-01, EXAM-02).

### EXAM-10: End-to-end test for question types

- Parent: Exams and assessments
- Labels: `test`, `easy`
- Size: S (1 point)
- Blocked by: EXAM-04, EXAM-05, AUTH-13

#### Summary
Add an end-to-end test that creates an exam with a single-answer, a multiple-answer and a short-text question, takes it as a student, and checks the score. It guards the whole question-type feature from the browser.

#### Background
End-to-end tests use Playwright in `tests/e2e/`. They run against a fresh database shared by all spec files in one run, so each spec uses its own roll numbers. `tests/e2e/exams.spec.ts` uses section C1 with rolls 3001 to 3003 and runs its tests in order with `test.describe.serial`, sharing the exam link in a `token` variable.

`tests/e2e/helpers.ts` has `createExam` (API setup, with a `NewQuestion` type that only describes single questions) and `seedStudent`. After AUTH-13 students must be signed in. AUTH-11 added a test-only sign-in helper in `tests/e2e/helpers.ts`; read it for its name. The helpers `takeExam` and `startExam` in the spec currently type a roll number and will have been changed by AUTH-13, so use the current versions.

#### What to build
1. Extend the `NewQuestion` type in `tests/e2e/helpers.ts` so it accepts the three question types.
2. In `tests/e2e/exams.spec.ts` add a test (or a small serial group) that creates an exam with one question of each type. Suggested marks: single 2, multiple 3, short 2, total 7. Use fake data only.
3. Take it as a freshly seeded student (for example roll `3101` in section C1, not used elsewhere). Use correct answers everywhere and assert `Your score: 7 / 7`.
4. Add a second student who gets the multiple question wrong by missing one option and types the short answer with different case and extra spaces. Assert the score you work out by hand (7 minus 3 is 4).
5. Suggested: create the exam through the API helper for speed. If a form-based builder exists, you may create one through the UI instead.

#### Edge cases and things to watch
- Do not reuse rolls from other specs.
- Check the exact score text, not only that a score appears.
- Radios and checkboxes: use `getByRole('radio')` and `getByRole('checkbox')` with exact names.
- Keep the exam window open for the whole test.

#### How to test
- `npm run test:e2e`
- Run only this file while working: `npx playwright test --config tests/e2e/playwright.config.ts tests/e2e/exams.spec.ts`
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Passes with `npm run test:e2e`.

#### Out of scope
- Changing app code. Report bugs on EXAM-04 or EXAM-05.
- Shuffle tests (EXAM-07, EXAM-08).

---

## EPIC: Project checkpoint marks

The instructor needs one place to record marks for each project checkpoint: Soft Checkpoint 1, Checkpoint 1, Checkpoint 2, Checkpoint 3 and Final Evaluation. Each checkpoint has a rubric made of any number of items, and each item has a name and max marks. Marks are entered in a grid with students as rows and rubric items as columns, with an optional comment per student.

The main beneficiary is the instructor, who today has no structured way to grade checkpoints, change a rubric without losing marks, or export the results. Students benefit later, when they can see their own marks and feedback (AUTH-16). Sub-issues in a suggested working order:

- CP-01: Checkpoint and rubric schema
- CP-02: Manage checkpoints
- CP-03: Rubric editor
- CP-04: Reorder checkpoints and rubric items
- CP-05: Marks entry grid
- CP-06: Keyboard navigation in the marks grid
- CP-07: Feedback comments
- CP-08: Default checkpoints for a new semester
- CP-09: Export checkpoint marks
- CP-10: Rubric change safety tests
- CP-11: End-to-end test for marks entry

Read docs/github-issues.md before you pick an issue. It explains how to claim an issue, name your branch, handle migrations, and what the definition of done is.

### CP-01: Checkpoint and rubric schema

- Parent: Project checkpoint marks
- Labels: `backend`, `hard`, `critical`
- Size: L (3 points)
- Blocked by: TERM-01

#### Summary
Add the four database tables that store project checkpoints, their rubric items, the marks given per student, and the feedback comments. Nothing in the app uses these tables yet, so this PR is safe to merge on its own. Every other CP issue builds on it, so it should be reviewed early.

#### Background
A checkpoint (for example "Checkpoint 1") belongs to one semester. It has a rubric: a list of items such as "Feature Completion" with a maximum mark. The instructor gives each student a mark per item and may leave a comment per checkpoint. The checkpoint total is not stored. It is always the sum of its items' max marks, so it can never go out of date.

A TypeORM migration is a file that creates or changes tables, and it runs once per database. Read "Database migration rules" in docs/github-issues.md before you start. The existing migrations in `backend/src/migrations/` are plain SQL inside `queryRunner.query(...)`. Copy that style, for example `1796774400000-AddExamTimer.ts`.

Entities live one per file in `backend/src/schemas/`. Copy `backend/src/schemas/exam_submissions.ts`: column types are written out (`{ type: 'integer' }`), `@Unique([...])` is used for composite uniqueness, and `@ManyToOne` plus `@JoinColumn` declares foreign keys.

The `semesters` table is created in TERM-01, so `checkpoints.semester_id` references it.

A foreign key stops you from inserting a row that points at a missing parent. With `ON DELETE CASCADE`, deleting the parent also deletes the children. SQLite in this project has foreign keys switched on (`tests/backend/db.test.ts` checks this). The older tables use no cascade, which is why `backend/src/routes/students/remove.ts` deletes children by hand. The new tables should cascade instead.

#### What to build
Backend
1. Add four entities, one file each, and register them in `backend/src/schemas/index.ts` (both the `export` list and the `entities` array). Suggested files: `checkpoints.ts`, `rubric_items.ts`, `checkpoint_marks.ts`, `checkpoint_comments.ts`.
   - `checkpoints`: `id`, `semester_id`, `name` (text), `position` (integer).
   - `rubric_items`: `id`, `checkpoint_id`, `name` (text), `max_marks` (real, so half marks work), `position` (integer).
   - `checkpoint_marks`: `id`, `rubric_item_id`, `student_id`, `marks` (real). Unique on `rubric_item_id` and `student_id`.
   - `checkpoint_comments`: `id`, `checkpoint_id`, `student_id`, `comment` (text). Unique on `checkpoint_id` and `student_id`.
2. Create one migration with `npm run migrate:create -- src/migrations/AddCheckpoints`. Write the `CREATE TABLE` statements by hand. In `down()`, drop the tables in the reverse order of creation.
3. Foreign keys with `ON DELETE CASCADE`: rubric items to checkpoint, marks to rubric item, comments to checkpoint. Suggested: also cascade from marks and comments to `students`, so the current student delete route keeps working once a student has marks. Write your choice in the PR description.
4. "Not graded" is represented by having no `checkpoint_marks` row. Do not store null or zero for it.

Shared
5. Add `shared/src/types/checkpoint.ts` with a row type for each table (compare `ExamRow` and `ExamSubmission` in `shared/src/types/exam.ts`) and export it from `shared/src/types/index.ts`.
6. In the same area add a helper that returns the max total of a checkpoint from its items. Suggested signature: `checkpointMaxTotal(items: { max_marks: number }[]): number`. Export it so both backend and frontend can use it.

Tests
7. Add `tests/shared/checkpoint.test.ts` for the helper: empty list, one item, several items, half marks.
8. Update the table list in `tests/backend/db.test.ts` ("creates all expected tables") to include the four new tables.
9. Add the four entities to the list of tables cleared in `useTestApp` in `tests/backend/helpers.ts`, children before parents.

#### Edge cases and things to watch
- The migration must work on a database that already has data. These are new tables, so it mainly means not touching existing ones.
- Do not add a unique constraint on `position`. Swapping two positions would fail halfway.
- Do not add any route or UI here. Routes come in CP-02 and later.
- `marks` must stay a real number. Integers would break half marks later.

#### How to test
- `npm run migrate:run`, then `npm run migrate:revert`, then `npm run migrate:run` again. All three must succeed.
- Check the foreign keys by hand: insert a checkpoint, an item and a mark in a scratch database, delete the checkpoint, and confirm the item and mark rows are gone.
- `npm run typecheck`, `npm test`
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Migration runs and reverts cleanly.
- [ ] Unit test for the total helper.
- [ ] Deleting a checkpoint in the database leaves no orphan items, marks or comments.

#### Out of scope
- Routes and pages for checkpoints (CP-02), rubric items (CP-03) and marks (CP-05).
- Default checkpoints for a new semester (CP-08).

### CP-02: Manage checkpoints

- Parent: Project checkpoint marks
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: CP-01

#### Summary
Give the instructor a page to see, create, rename and delete project checkpoints for a semester. Each checkpoint shows its rubric items and total. Deleting a checkpoint that already has marks must warn first, so work is never lost by accident.

#### Background
CP-01 added the tables. This issue adds the first routes and the first page that use them. The rubric items themselves are edited in CP-03, so here the page only shows the items and the total.

Route files live one per route under `backend/src/routes/<area>/` and are registered in `backend/src/app.ts`. Copy the pattern from `backend/src/routes/students/` (`list.ts`, `create.ts`, `update.ts`, `remove.ts`): `requireAdmin`, Joi validation, `createReply`, and `toId` from `backend/src/util/id.ts` for path ids. Validation is done as in `students/create.ts`, with `abortEarly: true` and `errors: { wrap: { label: false } }`.

The response envelope is always `{ success, data, error }`. A failed `createReply(res, 409, { error: '...' })` can only carry a message string, so the count of marks goes into the message text.

HTTP 409 means "the request conflicts with the current state". Here it means: this checkpoint has marks, send `?confirm=true` if you really want to delete it.

The frontend page should copy the structure of `frontend/src/pages/StudentsPage.tsx`: native `<dialog className="modal">` elements, `error` state, and a `load()` function. Add API functions to `frontend/src/api.ts`.

#### What to build
Backend (one file per route in `backend/src/routes/checkpoints/`, suggested `list.ts`, `create.ts`, `update.ts`, `remove.ts`)
1. `GET /api/checkpoints?semester_id=` returns checkpoints for that semester ordered by `position`, each with its items (ordered by `position`) and `max_total` from the helper in CP-01. Suggested: `semester_id` defaults to the active semester (the same default as TERM-05). If there is no active semester, return 404 `No active semester`.
2. `POST /api/checkpoints` with `{ semester_id?, name }`. Name is required and trimmed. Reply 201 with the created checkpoint. Suggested: `position` is the highest position in the semester plus one (0 for the first), not the row count, so deleted rows do not create ties.
3. `PUT /api/checkpoints/:id` with `{ name }` renames it. 404 `Checkpoint not found` for an unknown id.
4. `DELETE /api/checkpoints/:id`. Count the rows in `checkpoint_marks` that belong to its items. If the count is above zero and `?confirm=true` is missing, reply 409 with a message that includes the number, for example `This checkpoint has 12 marks that would be deleted. Send confirm=true to delete anyway.` With `confirm=true`, or when there are no marks, delete it. The cascade from CP-01 removes items, marks and comments. Suggested: count comments too and mention them in the message, so a checkpoint with only comments is not deleted silently.
5. Register the routes in `backend/src/app.ts`.

Shared
6. Add the response types (for example `CheckpointListItem` with an `items` array) to `shared/src/types/checkpoint.ts`.

Frontend
7. Add `frontend/src/pages/CheckpointsPage.tsx`, a route `/checkpoints` inside `ProtectedRoute` in `App.tsx`, and a `NavLink` in `frontend/src/components/Nav.tsx`.
8. The page lists each checkpoint with name, number of items and total. Provide create, rename and delete. Show a loading state, an empty state ("No checkpoints yet") and errors.
9. Delete flow: call delete without confirm. If it fails with 409, show the server message in a dialog with a "Delete anyway" button that retries with `confirm=true`. Suggested: the `request()` helper in `api.ts` only throws an `Error` with a message, so attach the HTTP status to that error (`Object.assign(new Error(msg), { status })`) so the page can tell 409 from other failures. Keep it small and note it in the PR.

#### Edge cases and things to watch
- The count must be computed on the server. Do not trust the browser to say "no marks".
- Return 404 for unknown ids on rename and delete.
- Reject an empty or whitespace-only name with 400.
- Do not delete in two steps (marks first, then checkpoint) without a transaction. The cascade does it for you.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`
- Add `tests/backend/routes/checkpoints.test.ts` with one `describe` per route, including: delete without marks, delete with marks and no confirm (409, count in the message, nothing deleted), delete with `confirm=true`, unknown id (404), and a request without login (401). Add the checkpoint tables to the cleanup list in `tests/backend/helpers.ts` if CP-01 did not.
- Manual: `npm run dev`, sign in, open the page, create a checkpoint, then delete it. To see the 409, insert a mark through the database or use the grid once CP-05 exists.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Tests for each route and the 409 case.
- [ ] Screenshot in the PR.
- [ ] The 409 dialog shows the number of marks that would be lost, and cancelling deletes nothing.

#### Out of scope
- Adding, editing or deleting rubric items (CP-03).
- Reordering (CP-04).
- Copying checkpoints into a new semester (CP-08).

### CP-03: Rubric editor

- Parent: Project checkpoint marks
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: CP-02

#### Summary
Let the instructor edit the rubric of a checkpoint: add items, rename them, change max marks and delete them. The editor shows the checkpoint total as items change. It must never silently lose marks that are already given.

#### Background
A rubric item has a name and a max mark, for example "Integration (1)". The checkpoint total is the sum of the max marks, computed with the helper from CP-01.

Two data-safety rules protect existing marks:
- Deleting an item that already has marks needs explicit confirmation. Without `?confirm=true` the API answers 409 and says how many marks would be lost. This is the same idea as CP-02, so reuse its approach (including how the frontend reads the 409).
- Lowering `max_marks` below a mark that was already given is rejected, because it would leave a mark like 3 out of 2. Confirmation does not override this one. The instructor must fix the marks first.

Copy route structure from `backend/src/routes/checkpoints/` (CP-02) and validation style from `backend/src/routes/students/create.ts`.

#### What to build
Backend (one file per route, suggested in `backend/src/routes/checkpoints/` or `backend/src/routes/rubric-items/`)
1. Suggested: `POST /api/checkpoints/:id/items` with `{ name, max_marks }`, 201 with the new item. `position` is the highest position in that checkpoint plus one.
2. Suggested: `PUT /api/rubric-items/:id` with `{ name, max_marks }`, used for both rename and max change. 404 `Rubric item not found` for an unknown id.
3. Suggested: `DELETE /api/rubric-items/:id`. If marks exist and `?confirm=true` is missing, reply 409 with the number of marks in the message. Otherwise delete.
4. Validation: `name` required and trimmed. `max_marks` is a number above 0. Suggested: allow multiples of 0.5 only (`Number.isInteger(max_marks * 2)`) and cap at 100. Use `convert: false` as in `routes/exams/create.ts` so `"5"` is not accepted as a number.
5. When `max_marks` is lowered, look for existing marks above the new value. If any, reply 409 and put the affected students in the message, for example `Marks above the new maximum: 2024-1-60-001 (3), 2024-1-60-002 (2.5)`. Suggested: list at most 10 and add `and N more`. Suggested status 409 (conflict with existing data). State your choice in the PR.
6. Register the routes in `backend/src/app.ts`.

Frontend (inside the page from CP-02, suggested as an expandable section or a detail view per checkpoint)
7. List items with name and max marks. Provide add, rename, change max and delete. Disable the buttons while a request runs.
8. Show the checkpoint total next to the list and update it as items are added, changed or deleted. Use the shared helper, not a copy of the sum.
9. Deleting an item with marks: show a dialog with the count from the 409 message and a "Delete anyway" button. Cancelling changes nothing.
10. When lowering max marks is rejected, show the server message with the student list inline next to the form.

#### Edge cases and things to watch
- Check the lowering rule on the server. Hiding it in the browser is not enough.
- An item id must only be editable through its own checkpoint. Do not let `PUT /api/rubric-items/:id` move an item to another checkpoint.
- Raising max marks never needs a warning.
- Renaming is always safe. Marks follow the item id, not the name.
- Empty or whitespace names, zero or negative max marks and non-numeric values return 400 with a clear message.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`
- Add to `tests/backend/routes/checkpoints.test.ts` (or a new file next to it): add item, rename, raise max, lower max with and without conflicting marks, delete without marks, delete with marks without confirm (409), delete with confirm, validation errors, and 401 without login. Insert marks directly with `insertRow` from `tests/backend/helpers.ts`.
- Manual: with curl or the UI, create an item with max 2, insert a mark of 2 in the database, then try to set the max to 1. You should get the rejection with the student listed.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Tests for each rule.
- [ ] Screenshot of the warning in the PR.
- [ ] The checkpoint total on the page updates after every change without a reload.

#### Out of scope
- Reordering items (CP-04).
- Entering marks (CP-05).
- A full audit of the rubric rules with extra tests is CP-10.

### CP-04: Reorder checkpoints and rubric items

- Parent: Project checkpoint marks
- Labels: `backend`, `frontend`, `medium`
- Size: M (2 points)
- Blocked by: CP-03

#### Summary
Let the instructor change the order of checkpoints and of rubric items inside a checkpoint using up and down buttons. The order is saved and decides the order of the grid columns and the checkpoint list everywhere.

#### Background
Both tables have a `position` column (CP-01). Lists are shown ordered by `position`. To reorder, the client sends the full list of ids in the new order, and the server rewrites `position` for all of them in one go.

A database transaction makes several writes succeed or fail together. If the server stopped halfway through rewriting positions, the list would be left half-changed. Use `db.transaction(async (manager) => { ... })` as in `backend/src/routes/students/remove.ts`. Read the `ponytail:` comment there: the SQLite driver shares one connection, so keep the transaction short and do all validation before opening it.

Sending the full list lets the server check that nothing is missing and nothing foreign is included. That protects against a stale page, for example when another tab added an item.

There is no drag-and-drop library in this project and the definition of done forbids a new dependency without approval. Use buttons.

#### What to build
Backend
1. Suggested: `PUT /api/checkpoints/order` with `{ semester_id, ids: number[] }` and `PUT /api/checkpoints/:id/items/order` with `{ ids: number[] }`. Register `/checkpoints/order` before `/checkpoints/:id` in `backend/src/app.ts`, because Express matches routes in registration order and `order` would otherwise be read as an id.
2. Validate: `ids` is an array of positive integers without duplicates. It must contain exactly the ids that currently belong to that semester (or checkpoint), no fewer and no more. Otherwise reply 400 with a clear message, for example `ids must list every checkpoint exactly once`.
3. Inside one transaction, set `position` to the index of each id in the list. Suggested: use 0, 1, 2 and so on, which also removes gaps left by deletes.
4. Reordering never touches marks or comments.

Frontend
5. Add an up and a down button on every checkpoint row and every rubric item row. Disable up on the first row and down on the last.
6. Give the buttons accessible labels that name the row, for example `Move Checkpoint 1 up`. They must be reachable and usable with Tab, Enter and Space.
7. After a move, send the new full order. Suggested: update the list only after the server confirms, which is the simplest way to keep screen and database equal. If the request fails, show the error and reload the list.
8. Keyboard focus must stay on the moved row's button after the list re-renders. If React loses focus when nodes move, restore it with a ref.

#### Edge cases and things to watch
- A stale list (another tab added or deleted an item) gives a 400. The page should show the message and reload instead of staying stuck.
- Ids from another checkpoint or semester must be rejected, not silently ignored.
- Do not add a unique constraint on `position`. Updating rows one by one inside the transaction would hit it.
- Lists of one item have nothing to reorder. Both buttons are disabled.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`
- Add to `tests/backend/routes/checkpoints.test.ts`: a valid reorder (check the order returned by the list route), a list with a missing id (400), a list with an id from another checkpoint or semester (400), a list with a duplicate id (400).
- Manual: move an item down, reload the page, and confirm the order stayed. Then use only the keyboard to move it back.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Tests for a valid reorder and both invalid cases.
- [ ] Order persists after reload.
- [ ] Both buttons work with the keyboard and have labels that name the row.

#### Out of scope
- Drag and drop.
- Reordering students in the grid. The grid order is by roll number (CP-05).

### CP-05: Marks entry grid

- Parent: Project checkpoint marks
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: CP-03, TERM-05

#### Summary
Build the marks entry grid. Students are rows, rubric items are columns, and a total column is computed at the end. The instructor can filter by section, edit many cells, and save all changes with one request.

#### Background
This is the page the instructor uses most. The grid must be fast to type into and must never save bad data.

Rules for the marks:
- A mark is between 0 and the item's max, inclusive.
- Half marks are allowed (0.5, 1.5 and so on). Other decimals are not.
- An empty cell means "not graded". It is not zero. In the database that is simply no row in `checkpoint_marks`. A real 0 is a row with `marks = 0`.

"Enrolled students" means the students enrolled in the checkpoint's semester (TERM-04 and TERM-05), not the old `students.section` column. `section_id` filters those enrollments to one section.

Copy backend structure from `backend/src/routes/exams/submissions.ts` and `backend/src/routes/students/list.ts`, and sort roll numbers as numbers with `localeCompare(b, undefined, { numeric: true })` as `routes/exams/export.ts` does. Copy the frontend structure from `frontend/src/pages/StudentsPage.tsx`.

#### What to build
Backend
1. `GET /api/checkpoints/:id/marks?section_id=` returns the enrolled students, the rubric items, the saved marks and each student's total. Suggested shape: `{ checkpoint: { id, name }, items: [{ id, name, max_marks }], sections: [{ id, name }], students: [{ student_id, roll_number, name, marks: { "<itemId>": number }, total }] }`. Students are sorted by roll number. A missing mark is simply absent from `marks`. Suggested: include `sections` so the page can fill its filter without another endpoint, because a section list route does not exist until TERM-10.
2. 404 `Checkpoint not found` for an unknown id. A `section_id` that is not in the checkpoint's semester returns an empty `students` list.
3. `PUT /api/checkpoints/:id/marks` with `{ marks: [{ student_id, rubric_item_id, marks: number | null }] }`. Suggested: `null` clears a mark, which deletes the row.
4. Validate every cell before writing anything. Reject with 400 and a message that names the cell, for example `2024-1-60-001: Feature Completion must be between 0 and 2`. Cases: mark above max, negative mark, not a multiple of 0.5, item not in this checkpoint, student not enrolled in the checkpoint's semester. Suggested status 400 for all of them.
5. Save in one transaction so the request is all or nothing. Suggested: `repo.upsert(rows, ['rubric_item_id', 'student_id'])`, which relies on the unique pair from CP-01. Reply `{ saved: <count> }`.
6. Register both routes in `backend/src/app.ts`.

Shared
7. Add the request and response types to `shared/src/types/checkpoint.ts`.

Frontend
8. Add the page (suggested route `/checkpoints/:id/marks`, linked from each checkpoint on the CP-02 page) and `api.ts` functions.
9. Header cells show the item name and max. The last column shows the total and the checkpoint max. Suggested: the total is the sum of entered marks.
10. A section filter above the grid.
11. Keep changed cells in state (for example a map keyed by `studentId:itemId`) and send only those on Save. Show an unsaved-changes indicator, and disable Save when nothing changed or a cell is invalid.
12. Mark invalid cells before saving: a red border plus `aria-invalid="true"`. Invalid means not a number, negative, above max, or not a multiple of 0.5.
13. Warn before leaving with unsaved changes. A `beforeunload` handler covers reload and closing the tab. Also confirm before switching the section filter. `App.tsx` uses `BrowserRouter`, and React Router's `useBlocker` only works with a data router, so for in-app links ask in the issue comments before converting the router.
14. Give each input an accessible label such as `Marks for 5001, Feature Completion`. CP-11 will use these labels to find the cells.
15. Show loading, empty ("No students enrolled") and error states.

#### Edge cases and things to watch
- Never treat an empty cell as 0.
- After a failed save keep the user's edits on screen and show the message.
- Do not trust the browser's validation. The server must check everything.
- Two instructors editing the same cell: the last save wins. That is acceptable here.
- 150 cells (25 students, 6 items) should not lag while typing. Measure before optimising.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`
- Add to `tests/backend/routes/checkpoints.test.ts`: a valid save, a mark above max, a negative mark, a student not enrolled, a half mark accepted, a 0.3 mark rejected, clearing a mark with null, and the section filter.
- Manual: open the grid, type values, try 3 in a column with max 2, save, reload, and confirm the saved values and totals.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Tests for a valid save, a mark above max, a negative mark, and a student not enrolled.
- [ ] Works for 25 students and 6 items without lag. Screenshot in the PR.
- [ ] An empty cell is saved as "not graded", and a typed 0 is saved as 0.
- [ ] The browser warns before leaving the page with unsaved changes.

#### Out of scope
- Keyboard navigation between cells (CP-06).
- Comments (CP-07).
- Excel download (CP-09).
- The end-to-end test (CP-11).

### CP-06: Keyboard navigation in the marks grid

- Parent: Project checkpoint marks
- Labels: `frontend`, `easy`
- Size: S (1 point)
- Blocked by: CP-05

#### Summary
Make the marks grid usable from the keyboard like a spreadsheet. Arrow keys and Enter move between cells, and Tab keeps working. This speeds up grading 25 students at a time.

#### Background
The grid from CP-05 is a table of inputs. By default the keyboard only moves with Tab, which goes row by row. Spreadsheet users expect Enter and the arrows to move between cells.

A trap: `<input type="number">` changes its value when you press ArrowUp or ArrowDown. If CP-05 used that type, you must either call `preventDefault()` on those keys or switch the cells to `type="text"` with `inputMode="decimal"`. If you change the input type, check that the validation from CP-05 still works. Also update any test that depends on it.

Another trap: ArrowLeft and ArrowRight move the text caret inside the input. Only jump to the next cell when the caret is already at the start or end, otherwise editing text becomes frustrating.

#### What to build
Frontend (the grid component from CP-05, no backend change)
1. Enter and ArrowDown move focus to the same column in the next row. ArrowUp and Shift+Enter move to the previous row.
2. ArrowRight moves to the next cell in the row when the caret is at the end of the text. ArrowLeft moves to the previous cell when the caret is at the start.
3. Tab and Shift+Tab keep their default behaviour. Do not intercept them.
4. At the edges (first row, last row, first and last column) do nothing.
5. When a cell gets focus by keyboard, select its text so typing replaces it.
6. Suggested: mark each input with `data-row` and `data-col` attributes and find the target with `querySelector`. This is simpler than a 2D array of refs. Note your choice in the PR.
7. Moving focus must not save, validate-and-block, or change values. Only typing does that.

#### Edge cases and things to watch
- Do not stop the default behaviour of keys outside the ones above. Typing digits, Backspace and Delete must still work.
- The section filter dropdown (`frontend/src/components/Select.tsx`) handles its own arrow keys. Make sure the grid handler only runs on grid cells.
- If a cell is disabled or hidden, skip it.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`. If the CP-11 test is already merged, it must still pass.
- Manual: open the grid with at least 3 students and 3 items. Type a mark, press Enter, and confirm focus moves down. Use all four arrows. Use Tab. Confirm no value changes from the arrow keys.
- Record a short screen capture showing these moves for the PR.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Short screen recording in the PR.
- [ ] Arrow keys never change a cell's value.
- [ ] Tab still moves through the cells.

#### Out of scope
- Copy and paste of many cells, drag fill, and undo.
- Any change to what is saved or how it is validated (CP-05).

### CP-07: Feedback comments

- Parent: Project checkpoint marks
- Labels: `backend`, `frontend`, `medium`
- Size: M (2 points)
- Blocked by: CP-05

#### Summary
Let the instructor leave a written feedback comment for each student on each checkpoint. Comments appear in the marks grid response and are later shown to students (AUTH-16).

#### Background
The `checkpoint_comments` table from CP-01 has one row per student per checkpoint (unique pair). Saving a comment is an upsert: insert the row, or update it when it exists. An empty comment means "remove the feedback", so the row is deleted rather than stored as an empty string.

Comments are saved separately from marks. The grid from CP-05 saves marks with one request. The comment dialog saves its own text immediately with its own request.

Copy the route style from the other `backend/src/routes/checkpoints/` files and the dialog style from `StudentsPage.tsx` (`<dialog className="modal">`).

#### What to build
Backend
1. `PUT /api/checkpoints/:id/comments/:studentId` with `{ comment }`. Add the file under `backend/src/routes/checkpoints/` and register it in `backend/src/app.ts`.
2. Trim the comment. If it is empty after trimming, delete the row if there is one and reply 200 with `{ comment: null }`. Deleting a comment that does not exist is not an error.
3. Otherwise upsert and reply 200 with `{ comment }`.
4. Limit the length. Suggested: 1000 characters. Longer comments get 400 `comment must be at most 1000 characters`.
5. 404 `Checkpoint not found` for an unknown checkpoint. Reject a student who is not enrolled in the checkpoint's semester with the same 400 message used in CP-05.
6. Extend the `GET /api/checkpoints/:id/marks` response from CP-05 with each student's `comment` (a string or `null`). Update the shared type.

Frontend
7. Add a comment button to each row of the grid. It opens a dialog with a text area (use `maxLength`), a character counter, Save and Cancel.
8. Show a visible marker on the row when a comment exists. Suggested: an inline SVG icon, since no icon library is installed and none should be added, plus an `aria-label` such as `Edit comment for 5001` or `Add comment for 5001`.
9. After saving, update the grid state so the marker changes without a reload. Show errors inside the dialog.
10. Saving a comment must not touch the unsaved mark edits in the grid.

#### Edge cases and things to watch
- Render comments as plain text. React escapes text by default, so do not use `dangerouslySetInnerHTML`. Students will read these later.
- Preserve line breaks if you want, but do not store HTML.
- A whitespace-only comment counts as empty.
- Keep the length limit on both sides: `maxLength` in the browser, validation on the server.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`
- Add to `tests/backend/routes/checkpoints.test.ts`: create, update (same student, text replaced, still one row), delete with an empty string, too-long comment (400), unknown checkpoint (404), not-enrolled student, and the comment appearing in the marks response.
- Manual: open a comment, save text, reload, confirm the icon and text. Clear the text and save, confirm the icon disappears.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Tests for create, update, and delete.
- [ ] Screenshot in the PR.
- [ ] Comments are included in the marks grid response.

#### Out of scope
- Showing comments to students (AUTH-16).
- Including comments in the Excel file (CP-09).

### CP-08: Default checkpoints for a new semester

- Parent: Project checkpoint marks
- Labels: `backend`, `frontend`, `medium`
- Size: M (2 points)
- Blocked by: CP-02, TERM-02

#### Summary
When the instructor creates a new semester, the semester should start with a ready-made list of checkpoints. They can copy the checkpoints and rubrics from an earlier semester, or get the standard five checkpoints with the example rubric. This saves re-typing the same rubric every semester.

#### Background
Checkpoints belong to a semester (CP-01), and each new semester starts empty. The course uses the same five checkpoints most semesters: Soft Checkpoint 1, Checkpoint 1, Checkpoint 2, Checkpoint 3 and Final Evaluation. docs/feature-gaps.md gives this example rubric:
- Feature Completion (2)
- Feedback (2)
- Integration (1)
- Code Explanation (2)
- Ownership (2)
- Problem Solving (1)

Copying means copying the structure only: checkpoint names, positions, rubric item names, max marks and positions. Marks and comments are never copied.

The semester create route and form come from TERM-02 (`POST /api/semesters` and the semesters page). Read them first and extend them. Do the checkpoint creation in the same transaction as the semester insert, so a failure never leaves a semester half set up. See `backend/src/routes/students/remove.ts` for the transaction pattern and its `ponytail:` note.

#### What to build
Backend
1. Add an optional field to the create semester body, for example `copy_checkpoints_from` (a semester id).
2. If it is set, copy that semester's checkpoints and their rubric items into the new semester, keeping the order. Reply 400 if the id does not exist.
3. If it is not set, create the five default checkpoints, each with the example rubric above. Suggested: keep the defaults in one constant, for example `backend/src/util/default-checkpoints.ts` (to be created), so the list is easy to change.
4. Run the semester insert and the checkpoint inserts in one transaction.
5. Suggested: if the source semester has no checkpoints, the new semester gets none. Do not fall back to the defaults silently. Say which you chose in the PR.

Frontend
6. On the create semester form add a "Copy checkpoints from" dropdown. Use `frontend/src/components/Select.tsx`. Suggested options: "Default checkpoints" (the default), followed by the existing semesters, newest first.
7. Send the choice with the create request. Reload the checkpoints page afterwards to see the result if you want to confirm it works.
8. Update `frontend/src/api.ts` and the shared input type.

#### Edge cases and things to watch
- The copy must not share rows. Changing the new semester's rubric must not change the old one.
- A semester that already exists and has no checkpoints is not backfilled here. The instructor can create them on the checkpoints page.
- Do not copy `marks` or `comments`.
- Existing semester tests from TERM-02 must keep passing. If creating a semester now also creates checkpoints, update assertions that count rows.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`
- Add backend tests for both paths: creating a semester with no source gives five checkpoints with the default items; creating a semester with a source gives an identical copy (names, order, items), and the source is unchanged. Also test an unknown source id (400) and that marks are not copied.
- Manual: create a semester from the UI with each option, then open the checkpoints page for it.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Tests for both paths.
- [ ] The create form has a working "Copy checkpoints from" dropdown.
- [ ] A failure while copying leaves no new semester behind.

#### Out of scope
- Editing the default list through the UI.
- Copying marks or comments.
- Creating semesters themselves (TERM-02).

### CP-09: Export checkpoint marks

- Parent: Project checkpoint marks
- Labels: `backend`, `frontend`, `easy`
- Size: S (1 point)
- Blocked by: CP-07

#### Summary
Add a button on the marks grid that downloads the checkpoint's marks as an Excel file. The file has one row per student, one column per rubric item, a total, and the comment. The instructor can use it for the university result system.

#### Background
The project already writes Excel files with `write-excel-file`. Read `backend/src/routes/exams/export.ts` and `backend/src/routes/sessions/export.ts` first, and follow them: `requireAdmin`, a 404 for an unknown id, a header row in bold, `type: Number` for numbers, the `XLSX_TYPE` content type, and a `Content-Disposition: attachment` header. Their tests use `readXlsx` and `binary` from `tests/backend/helpers.ts`, and `tests/backend/routes/exams.test.ts` has a ready example under `GET /api/exams/:id/export`.

The frontend does not call the API for exports. It uses a plain link: `<a className="btn-ghost export-link" href="/api/exams/${e.id}/export" download>` in `frontend/src/pages/ExamsPage.tsx`. The browser sends the login cookie with it.

#### What to build
Backend
1. `GET /api/checkpoints/:id/export` in `backend/src/routes/checkpoints/export.ts` (to be created), registered in `backend/src/app.ts`.
2. Rows: one per student enrolled in the checkpoint's semester, sorted by roll number as numbers (as in the exam export).
3. Columns: `roll`, one column per rubric item in `position` order, `total`, `comment`. Suggested: item headers include the max, for example `Feature Completion (2)`. Suggested: a student with no mark for an item gets an empty cell, not 0, so "not graded" stays visible. The total is the sum of the marks that exist.
4. Use a fixed sheet name such as `Marks`. Excel limits sheet names to 31 characters and forbids some characters, and checkpoint names can contain them.
5. Filename: `checkpoint-<id>-marks.xlsx`, matching `exam-<id>-submissions.xlsx`.
6. 404 `Checkpoint not found` for an unknown id.

Frontend
7. Add a "Download" link on the marks grid page, styled like the Export links.

#### Edge cases and things to watch
- Write comments as text cells. Text that starts with `=` must not become a formula. Keep the default string type.
- A checkpoint with no students still returns a valid file with only the header row.
- The file contains saved data only. Unsaved edits in the grid are not included. Consider saying that in a tooltip or the PR description.
- Do not include real names or emails in test data.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`
- Add to `tests/backend/routes/checkpoints.test.ts`: download the file, check the content type contains `spreadsheetml.sheet`, check the `Content-Disposition` header, parse it with `readXlsx`, and check the header row and the row count. Add a 404 test.
- Manual: click Download, open the file in Excel or LibreOffice, and compare with the grid.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Test checks the response headers and row count.
- [ ] The Download button on the grid downloads a file that opens in Excel.
- [ ] Ungraded items are empty cells in the file.

#### Out of scope
- A whole-gradebook export across checkpoints, exams and attendance (see the Reporting epic).
- Importing marks from a file.

### CP-10: Rubric change safety tests

- Parent: Project checkpoint marks
- Labels: `test`, `easy`
- Size: S (1 point)
- Blocked by: CP-04, CP-05

#### Summary
Add focused backend tests that prove rubric edits never lose marks silently. These are the rules that protect real grading data, so they deserve their own tests.

#### Background
Marks are stored per rubric item id. Renaming or reordering must not touch them. Deleting and lowering the max are risky, so CP-03 added the 409 warnings. CP-02 to CP-05 each add route tests, so some of this may already be partly covered. This issue adds one clear set of tests that states the promise: no marks are lost without confirmation.

`tests/backend/routes/checkpoints.test.ts` is the file named in the plan, and it will probably exist already because CP-02 creates it. If so, add a new `describe` block named after this promise and do not duplicate tests that exist. The route tests in `tests/backend/routes/exams.test.ts` show the pattern: `useTestApp()`, `expectSuccess`, `expectFailure`, `insertRow` and `insertStudent` from `tests/backend/helpers.ts`.

#### What to build
Tests (no production code, unless you find a real bug)
1. Setup helper in the test file: one semester (with its enrollments if needed), one checkpoint, two rubric items, two students, and a mark for each. Insert with `insertRow` so the setup does not depend on the routes under test.
2. Rename keeps marks: rename the checkpoint and one item, then read `checkpoint_marks` directly and confirm the same rows and values.
3. Reorder keeps marks: reorder the checkpoints and the items, then confirm the marks are unchanged.
4. Delete without confirm keeps marks: delete an item and delete the checkpoint without `confirm`, expect 409, then confirm all marks still exist.
5. Lowering max below a given mark is rejected: expect the rejection, the student listed in the message, and the stored max and marks unchanged.
6. Suggested: for contrast, one test that delete with `confirm=true` does remove the marks, so the rule is shown to work both ways.

#### Edge cases and things to watch
- Check the database after each request, not only the response. A route can answer 409 and still have changed data.
- Tests must be independent. The `beforeEach` in `useTestApp` clears tables, so add the checkpoint tables there if missing.
- If a test fails because of a real bug in an earlier issue, fix it in this PR and say so in the description.

#### How to test
- `npm test` for the file: `npx vitest run tests/backend/routes/checkpoints.test.ts`
- `npm run typecheck`
- Break a rule on purpose (for example remove the 409 check) and confirm the matching test fails, then restore it.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] All four cases covered.
- [ ] Each test reads the database to prove marks are still there.

#### Out of scope
- Browser tests (CP-11).
- Changing the rules or messages from CP-02 and CP-03.

### CP-11: End-to-end test for marks entry

- Parent: Project checkpoint marks
- Labels: `test`, `medium`
- Size: M (2 points)
- Blocked by: CP-05

#### Summary
Add a Playwright end-to-end test that follows the instructor's main marks workflow in a real browser: create a checkpoint, add rubric items, enter marks for two students, reload and check the totals. This catches breakage between the backend, the frontend and the database.

#### Background
Playwright drives a real Chromium browser against the app. The setup is in `tests/e2e/playwright.config.ts`: it starts a backend and a Vite server on test-only ports with a fresh database each run, and the instructor is already signed in through the saved state from `tests/e2e/global-setup.ts`. Tests run one at a time in a shared database.

Read `tests/e2e/students.spec.ts` and `tests/e2e/exams.spec.ts` first. Copy their style: role and label locators (`getByRole`, `getByLabel`, `getByPlaceholder`), a `dialog` helper, `test.describe.serial` when tests share state, and a comment at the top naming the data that only this file uses. Helpers such as `seedStudent` and `selectOption` are in `tests/e2e/helpers.ts`.

Rolls already used by other specs: 11xx, 2001 to 2003, 3001 to 3003, 4001, 4002. Sections already used: A1, B1, B2, C1, C2.

#### What to build
Tests
1. Create `tests/e2e/checkpoints.spec.ts` (to be created).
2. Seed two students through `seedStudent`. Suggested: rolls `5001` and `5002` in section `A2`, which no other spec uses. Write that in a comment at the top.
3. In the UI: open the checkpoints page and create a checkpoint with a unique name. Add two rubric items, for example max 2 and max 3.
4. Open the marks grid, filter to section A2, and type marks for both students. Suggested: 2 and 1.5 for the first student, 1 and 3 for the second. Save.
5. Check the totals on screen (3.5 and 4), reload the page, and check that the saved cell values and totals are still there.
6. Optional: a second test that an invalid mark (above max) shows an error and is not saved.
7. If CP-05 did not give inputs accessible labels, add them. The test should find cells by label, for example `Marks for 5001, Feature Completion`, and not by position.

#### Edge cases and things to watch
- Never wait with fixed sleeps. Use `expect(...).toBeVisible()` and other auto-waiting checks.
- The browser may show a `beforeunload` prompt if unsaved changes remain. Save before reloading.
- Do not rely on data created by other specs. Use unique names and the rolls above.
- If the grid is slow to load, wait for a row to be visible before typing.
- Keep the test short. Test one workflow, not every rule (the backend tests cover rules).

#### How to test
- `npm run test:e2e` runs everything. To run only this file: `npx playwright test --config tests/e2e/playwright.config.ts checkpoints`
- If Playwright says the browser is missing, run `npx playwright install chromium` once.
- Run it three times in a row to check it is not flaky.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Passes with `npm run test:e2e`.
- [ ] Marks and totals are still correct after a page reload.
- [ ] Passes three runs in a row.

#### Out of scope
- Keyboard navigation (CP-06) and comments (CP-07) tests.
- Backend rule tests (CP-10).

---

## EPIC: Assignments and teams

Instructors create assignments with deadlines. Students and teams submit links, and the instructor grades them. Team work is graded once and can be adjusted for each person, so one weak or strong contributor is treated fairly.

This epic helps the instructor, who stops collecting work by message and spreadsheet, and the students, who see due dates, status, marks and feedback in one place.

Sub-issues in the suggested working order:

- ASG-01: Assignments schema
- ASG-02: Manage assignments
- ASG-03: Late policy
- ASG-04: Teams schema
- ASG-05: Team formation
- ASG-06: Submissions schema
- ASG-07: Students submit a link
- ASG-08: Grade individual submissions
- ASG-09: File upload submissions
- ASG-10: Team submissions
- ASG-11: Team grading with individual adjustment
- ASG-12: End-to-end test for assignments

Read docs/github-issues.md before you pick an issue. It explains how to assign yourself, name your branch, open your pull request and what the definition of done is.

### ASG-01: Assignments schema

- Parent: Assignments and teams
- Labels: `backend`, `medium`, `critical`
- Size: M (2 points)
- Blocked by: TERM-01

#### Summary
Add the database table and shared type for assignments. An assignment is a piece of coursework with a due date, a mark limit, and a way to submit it (a link or a file). Nothing uses the table yet, so this is safe to merge on its own, but almost every other assignment issue depends on it.

#### Background
A migration is a small script that changes the database structure. TypeORM runs every migration once, in timestamp order, and records which ones ran. Each migration has an `up()` that applies the change and a `down()` that undoes it. See `backend/src/migrations/1796947200000-ExamWindow.ts` for a short example and `1796428800000-InitialSchema.ts` for `CREATE TABLE` with foreign keys. Read "Database migration rules" in `docs/github-issues.md` before you start.

Entities live in `backend/src/schemas/`. Copy the style of `exams.ts` and `sessions.ts`: column types are written out (`type: 'text'`), timestamps are `text`, and a fixed set of values uses `simple-enum` (see `status` in `sessions.ts`). Entities are registered in `backend/src/schemas/index.ts` twice, once in the `export` list and once in the `entities` array.

Dates are stored as ISO 8601 UTC text, the same way `ExamEntity.starts_at` is stored. The semesters table and `SemesterEntity` come from TERM-01.

#### What to build
Backend
1. Create `backend/src/schemas/assignments.ts` with `AssignmentEntity` (table `assignments`):
   - `id`: integer, generated primary key
   - `semester_id`: integer, foreign key to `semesters`
   - `title`: text
   - `description`: text, markdown. Suggested: not null, default empty string.
   - `due_at`: text, ISO 8601 UTC
   - `max_marks`: integer. Suggested: integer like `SessionEntity.max_marks`; the route validates it is above 0.
   - `is_team`: boolean, default false
   - `submission_type`: `simple-enum` of `link` or `file`. Suggested: default `link`.
   - `created_at`: text, default `CURRENT_TIMESTAMP`
2. Export it from `backend/src/schemas/index.ts` (both places).
3. Create the migration with `npm run migrate:create -- src/migrations/AddAssignments`, then write `up()` (`CREATE TABLE`, with the foreign key and the `CHECK` for `submission_type`) and `down()` (`DROP TABLE`).

Shared
4. Create `shared/src/types/assignment.ts` with `SubmissionType` and an `Assignment` interface matching the row (`is_team` is a `boolean`). Export it from `shared/src/types/index.ts`.

Tests
5. Add cases to `tests/backend/schemas.test.ts`: defaults are filled, an invalid `submission_type` is rejected, an unknown `semester_id` is rejected by the foreign key.

#### Edge cases and things to watch
- SQLite stores booleans as 0 and 1. Reading through the repository gives `true` or `false`, but raw queries (`getRawMany`, `db.query`) give 0 and 1. Remember this when a later issue writes a raw query.
- `down()` must remove everything `up()` created. Do not leave the table behind.
- Migration filenames sort by timestamp. If someone else merges a migration after you branched, recreate yours so it runs last.
- Do not add the late policy columns here. They belong to ASG-03.

#### How to test
- `npm run typecheck`
- `npm test`
- `npm run migrate:run`, then `npm run migrate:show`, then `npm run migrate:revert`, then `npm run migrate:run` again. All four must succeed.
- Repeat on a copy of a database that already has students, sessions and exams.
- Optional check of the table: `sqlite3 backend/data.sqlite ".schema assignments"`.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Migration runs and reverts cleanly.
- [ ] `AssignmentEntity` and the shared type exist with the fields listed above.
- [ ] The new tests in `tests/backend/schemas.test.ts` pass.

#### Out of scope
- Routes and pages for assignments (ASG-02).
- Late policy columns (ASG-03).
- Submissions (ASG-06).

### ASG-02: Manage assignments

- Parent: Assignments and teams
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: ASG-01

#### Summary
The instructor can create, edit, list and delete assignments from a new page. Students can list and read the assignments of their semester. This is the base that submissions, late policy and grading build on.

#### Background
Instructor routes follow the one-file-per-route pattern. Look at `backend/src/routes/exams/create.ts` (Joi validation, ISO date checks with `convert: false`), `routes/students/update.ts` (`PUT` with 404), and `routes/students/remove.ts` (delete). Each router is registered in `backend/src/app.ts` with `app.use('/api', ...)`. Replies always go through `createReply`, which can only send `{ data }` or `{ error }`.

Instructor pages are in `frontend/src/pages/`. `StudentsPage.tsx` shows the pattern for a list with an in-page `<dialog className="modal">` for create, edit and delete confirmation. `ExamsPage.tsx` shows `datetime-local` inputs, `toIso` and the exported `fmtDateTime`. `ExamPage.tsx` renders markdown with `react-markdown`, which is already installed and does not render raw HTML.

The assignment table comes from ASG-01. Delete with confirmation works like CP-02: a delete that would remove data returns 409 until the client repeats it with `?confirm=true`.

#### What to build
Backend
1. `GET /api/assignments` (admin). Optional `?semester_id=`. Suggested: default to the active semester, return rows ordered by `due_at`.
2. `POST /api/assignments` (admin). Body: `semester_id` (Suggested: optional, default active semester, 400 if none), `title`, `description`, `due_at` (ISO), `max_marks` (positive integer), `is_team`, `submission_type`. Reply 201 with the row. 400 on invalid input with a readable message.
3. `PUT /api/assignments/:id` (admin). Same fields except `semester_id`. 404 `Assignment not found`.
4. `DELETE /api/assignments/:id` (admin). If the assignment has submissions and `?confirm=true` is missing, reply 409 and delete nothing. Suggested: put the count in the message, for example `This assignment has 12 submissions. Delete anyway?`. Otherwise reply `{ deleted: true }`.
5. Student routes with `requireStudent` (AUTH-07): `GET /api/me/assignments` and `GET /api/me/assignments/:id`. Suggested: the paths follow the `/api/me/...` pattern of AUTH-14 to AUTH-16, and "their semester" means the semester of the student's enrollment (TERM-04). An assignment from another semester is a 404.

Shared and frontend
6. Add input types next to `Assignment`, and API functions in `frontend/src/api.ts`.
7. Create `frontend/src/pages/AssignmentsPage.tsx`, route `/assignments`, and a nav link in `frontend/src/components/Nav.tsx`. List title, due date (`fmtDateTime`), type (individual or team) and max marks. Create and edit in a dialog with a markdown textarea and a live preview beside it. Delete uses a confirmation dialog that shows the 409 message and a "Delete anyway" button. Show loading, empty (`No assignments yet.`) and error states.
8. Suggested: offer only `link` in the form until ASG-09 is approved, because a `file` assignment could not be submitted yet.

#### Edge cases and things to watch
- The submissions table comes from ASG-06, and `requireStudent` from AUTH-07. Neither is listed as a blocker here. If they are not merged when you start, build the admin half first and ask in the issue comments how to handle step 4's count and step 5. Do not write your own student guard.
- Reject `due_at` values that are not valid ISO dates. Store them as UTC like `exams/create.ts`.
- Never render the description as raw HTML.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`
- Add `tests/backend/routes/assignments.test.ts`: each route for no session (401), admin, and student where it applies.
- Manual: create an assignment, edit it, check the preview, delete it, and open `/api/me/assignments` as a student.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Tests for each route and each role.
- [ ] Screenshot in the PR.
- [ ] A student cannot read an assignment from another semester.

#### Out of scope
- Late policy fields (ASG-03).
- Submitting and grading (ASG-07, ASG-08).
- Read-only archived semesters (TERM-13).

### ASG-03: Late policy

- Parent: Assignments and teams
- Labels: `backend`, `frontend`, `medium`
- Size: M (2 points)
- Blocked by: ASG-02

#### Summary
Let the instructor set a late penalty and an optional hard cutoff on each assignment. A shared function decides, from the due date, the submit time and the policy, whether a submission is allowed and how many percent of penalty it gets.

#### Background
A policy has two settings. `late_penalty_percent_per_day` is how many percent are lost for each day after the due date. `hard_cutoff_at` is the moment after which no submission is accepted; null means late work is always accepted. Nothing enforces the policy until ASG-07 calls your function, but the instructor can already set and see it.

Pure functions that both sides use live in `shared/src/util/`. `attendanceMarks` in `shared/src/util/grading.ts` is a close example: a small function with tests in `tests/shared/grading.test.ts`. Time comparisons use `Date.parse` on ISO strings, as in `backend/src/util/exam-timer.ts`.

Adding columns to an existing table needs a new migration. `backend/src/migrations/1796774400000-AddExamTimer.ts` shows `ALTER TABLE ... ADD COLUMN`.

#### What to build
Backend
1. Add `late_penalty_percent_per_day` (Suggested: real, not null, default 0) and `hard_cutoff_at` (nullable ISO text) to `AssignmentEntity`, with a new migration and a working `down()`.
2. Accept both in the create and update routes from ASG-02. Validation: percent between 0 and 100, `hard_cutoff_at` after `due_at` (400 `hard_cutoff_at must be after due_at`). Return them in every assignment response.

Shared
3. Update the `Assignment` type and the input types.
4. Add `shared/src/util/late-policy.ts`, exported from `shared/src/util/index.ts`. Suggested signature: `checkLateness(dueAt, submittedAt, { late_penalty_percent_per_day, hard_cutoff_at })` returning `{ allowed: boolean; penalty_percent: number }`. Suggested rules:
   - At or before `due_at`: allowed, 0 penalty.
   - After `due_at`: every started 24 hours counts as one day, so one minute late is one day.
   - Penalty is days times the per-day percent, capped at 100.
   - After `hard_cutoff_at`: not allowed. Exactly at the cutoff is still allowed.

Frontend
5. Add two fields to the assignment form: penalty percent per day (number) and hard cutoff (`datetime-local`, optional, clearable).
6. On the assignment list, show the policy in one line, for example `Late: 10% per day, closes Dec 20, 2026, 11:59 PM`, or `No late penalty`.

#### Edge cases and things to watch
- The default must stay zero penalty and no cutoff, so existing assignments behave as before.
- Compare real instants (`Date.parse`), never strings.
- Decide the rounding rule once and write it in the PR description.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`
- `npm run migrate:run`, `npm run migrate:revert`, `npm run migrate:run`.
- Add `tests/shared/late-policy.test.ts` and extend `tests/backend/routes/assignments.test.ts` for the new fields and the 400 case.
- Manual: set a policy in the form and see it in the list.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Unit tests: on time, one minute late, two days late, after the cutoff.
- [ ] Existing assignments keep a zero penalty and no cutoff.

#### Out of scope
- Applying the policy to a real submission (ASG-07).
- Subtracting the penalty from marks automatically. The source does not ask for it.

#### Open question for instructor
what late policy should the course use (penalty per day, maximum penalty, hard cutoff)? Build the configurable version and keep zero penalty as the default until this is answered.

Ask this in the issue comments. You may build the configurable version meanwhile, but do not change the defaults until the answer is written in the issue.

### ASG-04: Teams schema

- Parent: Assignments and teams
- Labels: `backend`, `medium`, `critical`
- Size: M (2 points)
- Blocked by: TERM-04

#### Summary
Add the tables for teams and team members, plus the rule that a student can be in only one team per semester. Team formation (ASG-05), team submissions and the GitHub activity pages all build on this.

#### Background
A team belongs to a semester and a section (both from TERM-01 and TERM-03). `team_members` links students to teams. A student may join one team in each semester, but the `team_members` columns in the source have no semester. That means the database cannot enforce the rule with a simple unique constraint, so the check lives in code. Because of that, every place that adds a member must go through the same function.

Look at `backend/src/util/active-session.ts` for the style of a small shared backend helper and `backend/src/routes/students/remove.ts` for how foreign keys block deletes (there is a comment about transactions on the shared SQLite connection). Entities follow `backend/src/schemas/exam_submissions.ts` (`@ManyToOne` with `@JoinColumn`). Read "Database migration rules" in `docs/github-issues.md`.

#### What to build
Backend
1. `backend/src/schemas/teams.ts`: `TeamEntity` (table `teams`) with `id`, `semester_id`, `section_id`, `name`, `repo_url` (nullable text). Foreign keys to `semesters` and `sections`.
2. `backend/src/schemas/team_members.ts`: `TeamMemberEntity` (table `team_members`) with `team_id` and `student_id`. Suggested: a composite primary key of both columns, so the same pair cannot exist twice.
3. Suggested: foreign keys with `ON DELETE CASCADE` on both columns, so deleting a team or a student removes the membership rows and `DELETE /api/students/:id` keeps working. Set `onDelete: 'CASCADE'` on the entity relations too.
4. Register both entities in `backend/src/schemas/index.ts`, and write one migration with a working `down()`.
5. Add `backend/src/util/teams.ts` with a function such as `addTeamMember(db, teamId, studentId)` that refuses (returns false) when the student is already in a team of the same semester, in this team or another. Suggested: do the check and insert in one `INSERT ... SELECT ... WHERE NOT EXISTS` statement, so two simultaneous requests cannot both succeed.

Shared
6. Add `shared/src/types/team.ts` with `Team` and `TeamMember`, exported from the types index.

Tests
7. Add `tests/backend/teams.test.ts` (use `createDb(':memory:')` like `tests/backend/schemas.test.ts`): a student cannot join a second team in the same semester, can join a team in another semester, and cannot be added twice to the same team.

#### Edge cases and things to watch
- `team_members` may not know the semester, so look it up through `teams`.
- The same student in the same team twice must also be refused.
- Do not add a team size limit here. The source does not ask for one.

#### How to test
- `npm run typecheck`, `npm test`
- `npm run migrate:run`, `npm run migrate:revert`, `npm run migrate:run`
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Migration runs and reverts cleanly.
- [ ] A student cannot be in two teams of the same semester. Test this.

#### Out of scope
- Routes and pages (ASG-05).
- Checking that a member is enrolled in the team's section (ASG-05).
- The `repo_url` field in the UI (GH-01).

### ASG-05: Team formation

- Parent: Assignments and teams
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: ASG-04, AUTH-10

#### Summary
The instructor can form teams for each section, and each student sees their team and teammate on their home page. Teams are the unit for team assignments, and the course asks for teams of two.

#### Background
ASG-04 added `teams`, `team_members` and the helper that refuses a second team per semester. This issue is the routes and pages on top. A team's semester is the semester of its section, so the create route needs only a `section_id`. A student can be a member only if they are enrolled in that section (enrollments come from TERM-04).

Copy route patterns from `backend/src/routes/students/` and the page layout from `frontend/src/pages/StudentsPage.tsx` (section picker, dialogs). The student home page is created in AUTH-10.

#### What to build
Backend
1. `GET /api/teams?section_id=`. Suggested response: `{ teams, unassigned }`, where each team has its members (`student_id`, `roll_number`, `name`) and `unassigned` lists enrolled students with no team yet.
2. `POST /api/teams` with `{ section_id, name }`, reply 201.
3. `PATCH /api/teams/:id` with `{ name }`. 404 `Team not found`.
4. `DELETE /api/teams/:id`, reply `{ deleted: true }`. Members are removed with it.
5. `POST /api/teams/:id/members` with `{ student_id }`. 400 if the student is not enrolled in the team's section. 409 `Student is already in a team` if the helper from ASG-04 refuses.
6. `DELETE /api/teams/:id/members/:studentId`. 404 if not a member.
7. Student: `GET /api/me/team` with `requireStudent`. Suggested: return `{ id, name, teammates: [{ name }] }` or `null`. Share only names with teammates.
8. Do not enforce a team size on the backend; "teams of two" is how the page works.

Frontend
9. Instructor page `frontend/src/pages/TeamsPage.tsx`, route and nav link. Section picker, the unassigned students, and the teams with their members. Create a team by picking two unassigned students. Moving a student calls remove, then add. If the add fails, show the error and reload.
10. Student home: show the team name and teammate, or `You have not been placed in a team yet.`

#### Edge cases and things to watch
- Validate `section_id` and `student_id` exist (404 or 400, not 500).
- Moving a student between teams is two calls. Reload after a failure so the page shows the real state.
- Empty teams can exist. Show them and allow deletion.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`
- Add `tests/backend/routes/teams.test.ts`: every route for 401 and admin, adding a student who is already in a team, and adding a student from another section.
- Manual: form two teams, move a student, and check the student home page.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Tests for each route and for adding a student who is already in a team.
- [ ] Screenshot in the PR.
- [ ] Members must be enrolled in the team's section.

#### Out of scope
- Team assignments and grading (ASG-10, ASG-11).
- The repository link (GH-01).

### ASG-06: Submissions schema

- Parent: Assignments and teams
- Labels: `backend`, `medium`
- Size: M (2 points)
- Blocked by: ASG-01, ASG-04

#### Summary
Add the table that stores what a student or a team hands in for an assignment, including the late penalty and the marks. A row belongs to exactly one owner, either a student or a team. Nothing uses the table yet.

#### Background
Individual assignments are owned by a student, team assignments by a team. That is why both `student_id` and `team_id` exist but only one may be filled. SQLite can enforce this with a `CHECK` constraint, the same way the sections and session status are checked in `backend/src/migrations/1796428800000-InitialSchema.ts`. `tests/backend/schemas.test.ts` already tests `CHECK` and foreign key failures, so copy that style.

Entities follow `backend/src/schemas/exam_submissions.ts`, which also has a unique pair and `@ManyToOne` relations. Read "Database migration rules" in `docs/github-issues.md`.

#### What to build
Backend
1. `backend/src/schemas/assignment_submissions.ts` with `AssignmentSubmissionEntity` (table `assignment_submissions`):
   - `id`, `assignment_id` (foreign key), `student_id` (nullable foreign key), `team_id` (nullable foreign key)
   - `url`: text. Suggested: nullable, because a file submission (ASG-09) has no link and SQLite cannot easily relax NOT NULL later.
   - `file_path`: nullable text
   - `submitted_at`: text. Suggested: ISO 8601 UTC, no database default. The route sets `new Date().toISOString()`. The `CURRENT_TIMESTAMP` format (`YYYY-MM-DD HH:MM:SS`) is not ISO and Node reads it as local time, which breaks late checks.
   - `penalty_percent`: real, default 0
   - `marks`: nullable real. `feedback`: nullable text.
2. Exactly one of `student_id` or `team_id` is set. Suggested: a `CHECK` constraint (`@Check` on the entity and in the migration), so the database enforces it.
3. Suggested: unique on `assignment_id, student_id` and on `assignment_id, team_id`. SQLite treats NULLs as different, so both can exist.
4. Suggested foreign key actions: `assignment_id` and `student_id` `ON DELETE CASCADE` (so ASG-02's confirmed delete and `DELETE /api/students/:id` work), `team_id` left as the default so a team with submissions cannot be deleted by accident. ASG-10 handles the delete-team case. Write your choice in the PR description.
5. Register the entity in `backend/src/schemas/index.ts` and add the migration with a working `down()`.

Shared
6. Add `AssignmentSubmission` to `shared/src/types/assignment.ts`.

Tests
7. In `tests/backend/schemas.test.ts`: both owners set fails, neither set fails, duplicates fail, an unknown `assignment_id` fails, and deleting a student removes their submission.

#### Edge cases and things to watch
- The `CHECK` must allow exactly one set, not "at least one".
- The migration is a new table, so existing data is not touched. Still test it on a database with data.

#### How to test
- `npm run typecheck`, `npm test`
- `npm run migrate:run`, `npm run migrate:revert`, `npm run migrate:run`
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Migration runs and reverts cleanly.
- [ ] Exactly one of `student_id` or `team_id` is enforced and tested.

#### Out of scope
- Routes and pages (ASG-07, ASG-08, ASG-10).
- The adjustments table (ASG-11).

### ASG-07: Students submit a link

- Parent: Assignments and teams
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: ASG-03, ASG-06, AUTH-07, AUTH-10

#### Summary
A signed-in student can submit a link for an individual assignment and see its status. The server applies the late policy and saves the penalty. The instructor's grading comes later in ASG-08.

#### Background
The link will be opened by the instructor, so it is untrusted input. A `javascript:` link would run code in the instructor's browser, so only `https` links are allowed. Check on the server; the frontend check is only for convenience.

The route uses `requireStudent` (AUTH-07), which gives `req.user.student_id`. Never read the student from the request body. The late check uses the shared function from ASG-03, with the server clock (`new Date().toISOString()`), never a time sent by the client. The unique-violation handling in `backend/src/routes/exams/submit.ts` (`SQLITE_CONSTRAINT_UNIQUE` returns 409) is the pattern for double clicks.

#### What to build
Backend
1. `POST /api/assignments/:id/submission` with `{ url }`, student only.
   - 404 if the assignment does not exist or is not in the student's semester.
   - Suggested: 400 `This is a team assignment` for team assignments and for `file` assignments.
   - 400 if `url` is not a valid `https` URL. Suggested: parse with `new URL(...)`, require `protocol === 'https:'`, max 2048 characters.
   - Run the late policy. If not allowed, 403 `Submissions are closed for this assignment`.
   - If the student already submitted before `due_at`, replace the row (new `url`, new `submitted_at`). Suggested: after `due_at`, an existing submission is locked (409), and a graded one is locked at any time.
   - Save `penalty_percent`. Reply 201 for a new row and 200 for a replacement, with the submission.
2. Extend `GET /api/me/assignments` and `GET /api/me/assignments/:id` (ASG-02) with the student's `submission` (or null).

Frontend
3. `frontend/src/pages/StudentAssignmentsPage.tsx` at `/me/assignments` and a nav link in the student nav. Show title, due date and status: not submitted, submitted, or late (Suggested: late means `submitted_at` is after `due_at`). Team assignments show `Team submission coming soon`.
4. A detail page at `/me/assignments/:id` with the markdown description (`react-markdown`), the policy, and a form with one URL field. Show the current link, loading, error and success states.
5. Render the saved link with `target="_blank"` and `rel="noopener noreferrer"`, and only if it starts with `https://`.

#### Edge cases and things to watch
- `new URL('javascript:alert(1)')` parses fine, so check the protocol.
- Replacing a submission must reset `penalty_percent` using the new time.
- Two quick clicks must not create two rows or a 500.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`
- Extend `tests/backend/routes/assignments.test.ts` (or add `assignment-submissions.test.ts`): valid link, `javascript:` link, late submission with the penalty saved, after the hard cutoff, resubmit, not signed in, another semester.
- Manual: submit, resubmit, then use curl with a `http://` URL and expect 400.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Tests for a valid link, a `javascript:` link, a late submission, and one after the hard cutoff.
- [ ] Screenshots of each status.

#### Out of scope
- Team submissions (ASG-10).
- File uploads (ASG-09).
- Marks and feedback (ASG-08).

### ASG-08: Grade individual submissions

- Parent: Assignments and teams
- Labels: `backend`, `frontend`, `medium`
- Size: M (2 points)
- Blocked by: ASG-07

#### Summary
The instructor can see all submissions for an assignment, enter marks and feedback, and the student sees them once graded.

#### Background
`backend/src/routes/exams/submissions.ts` and `frontend/src/pages/ExamSubmissionsPage.tsx` are the closest examples: an admin list that joins submissions with students. Marks live on the submission row (`marks`, `feedback`, from ASG-06). The late penalty is shown to the instructor but is not subtracted automatically: the source does not say so. Suggested: the instructor types the final mark.

#### What to build
Backend
1. `GET /api/assignments/:id/submissions` (admin): per submission `id`, student `roll_number` and `name`, `url`, `submitted_at`, `penalty_percent`, `marks`, `feedback`. 404 if the assignment does not exist.
2. `PUT /api/assignments/:id/submissions/:submissionId` (admin) with `{ marks, feedback }`. `marks` must be a number from 0 to the assignment's `max_marks`; otherwise 400 with a clear message. Suggested: `feedback` optional, up to 2000 characters, empty becomes null. 404 if the submission does not belong to that assignment. Write it on the submission row so ASG-11 can reuse it for team marks.
3. Extend the student routes from ASG-07 so `GET /api/me/assignments/:id` returns `marks` and `feedback`, only when graded.

Frontend
4. `frontend/src/pages/AssignmentSubmissionsPage.tsx` at `/assignments/:id/submissions`, with a link from each row of the assignment list. Columns: roll, name, link (https only, new tab), late flag, penalty, editable marks, editable feedback, and a Save button per row with saved or error feedback. Loading and empty states (`No submissions yet.`).
5. Student detail page: show `marks / max_marks` and feedback when graded, nothing when not.

#### Edge cases and things to watch
- Reject marks above `max_marks` and below 0 on the server, not only in the input.
- Do not show `0` for an ungraded submission. `null` means not graded.
- A graded submission is locked against replacement (ASG-07).
- Students must never see other students' marks.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`
- Backend tests: no session 401, valid marks, marks above max, negative marks, wrong assignment id, student sees marks only after grading.
- Manual: grade a submission, then open the student page.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Backend tests and screenshots.
- [ ] Marks outside 0 to `max_marks` are rejected.

#### Out of scope
- Team marks and adjustments (ASG-11).
- Showing team names (ASG-10).
- Automatic penalty deduction.

### ASG-09: File upload submissions

- Parent: Assignments and teams
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: ASG-07

#### Summary
Let students submit one file for assignments whose type is `file`, and let only the owner and the instructor download it. This is optional until the instructor decides links are not enough.

#### Background
Uploads are risky: a file name can contain `../`, a file type can be faked, and an uploaded HTML or SVG file could run script if it is served inline. The server must choose the name, check the type, and force a download. Express does not parse file uploads by itself (`express.json()` only reads JSON), so this issue likely needs a package such as `multer`.

The `request()` helper in `frontend/src/api.ts` always sends JSON, so uploads need a separate `fetch` with `FormData` and no manual `Content-Type` header.

#### Open question for instructor
are file uploads needed, or are links (GitHub repo, PR URL, deployed URL) enough? Uploads likely need a new dependency such as `multer`, which needs approval. Do not start until this is answered.

Get this answered in the issue comments before you start any part of this issue.

#### What to build (if approved)
Backend
1. Accept one file per submission on the submission route, with a size limit (Suggested: 10 MB) and an allow list of types (Suggested: `.pdf`, `.zip`, `.png`, `.jpg`). Check the extension from the allow list, not the name the client sends as a type.
2. Store files outside the web root with generated names (for example `crypto.randomUUID()` plus the allowed extension). Never use the original file name in the path. Store the generated name in `file_path`.
3. Download routes: one for the owner (the student, or a team member) and one for the instructor. Everyone else gets 404. Send `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`.
4. multer errors (for example too large) are not HTTP errors, so the global handler in `backend/src/app.ts` would answer 500. Catch them in the route and answer 413 or 400.
5. Add the upload folder setting to `backend/.env.example` as a placeholder. Delete the old file when a submission is replaced.

Frontend
6. A file input on the student detail page for `file` assignments, and a download link on the instructor page.

#### Edge cases and things to watch
- `.github/workflows/deploy.yml` runs `rsync --delete` into the app folder and excludes only `*.sqlite*`, so an upload folder inside the app folder is wiped on each deploy. Use a folder outside the app folder, or change the workflow. That change affects production, so get the instructor's confirmation first.
- `nginx.conf` has no `client_max_body_size`, so nginx refuses bodies above 1 MB by default. Production needs a change too, with the same confirmation.
- Add the upload folder to `.gitignore`.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`
- Tests in `tests/backend/`: too-large file, wrong type, another student downloading, owner and admin downloading, a name like `../../x.pdf`.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Tests for too-large files, wrong type, and another student trying to download.
- [ ] The answer to the open question is written in the issue before work starts.

#### Out of scope
- Link submissions (ASG-07).
- Virus scanning or previews.

### ASG-10: Team submissions

- Parent: Assignments and teams
- Labels: `backend`, `frontend`, `medium`
- Size: M (2 points)
- Blocked by: ASG-05, ASG-08

#### Summary
For team assignments, one submission belongs to the team. Either member can submit it, see it and replace it before the deadline. The instructor sees the team name.

#### Background
ASG-07 handles individual assignments and returns an error for team assignments. Team submissions use the same route and rules (https only, late policy, replace before the deadline), but the row is stored with `team_id` and `student_id` null (ASG-06). The team is found through `team_members` and `teams` for the assignment's semester (ASG-04).

Reuse the ASG-07 code; do not copy it. Move the shared checks into a small helper if needed.

#### What to build
Backend
1. In `POST /api/assignments/:id/submission`, branch on `is_team`. Find the student's team, then create or replace the team's row. 403 `You are not in a team yet` if there is none.
2. In `GET /api/me/assignments` and `/:id`, find the submission by the student's team for team assignments. Suggested: add `team: { name, teammates: [{ name }] }`.
3. `GET /api/assignments/:id/submissions` (ASG-08) returns the team name for team rows.
4. `DELETE /api/teams/:id` (ASG-05): return 409 if the team has submissions, because the foreign key from ASG-06 would otherwise cause a 500.

Frontend
5. Remove `Team submission coming soon`. On the student page say the submission is shared with the teammate, by name.
6. Instructor list: show the team name for team rows.

#### Edge cases and things to watch
- A student in no team cannot submit.
- A student moved to another team does not see the old team's submission.
- The schema does not record which member submitted, so do not add that field here.
- Marks set on a team row are the team mark. ASG-11 adds individual adjustments.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`
- Add backend tests: member A submits, member B sees it, a student from another team cannot, a student without a team gets 403, member B replaces before the deadline.
- Manual: use two student sessions in two browsers.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Tests: member A submits, member B sees it, a student from another team cannot.
- [ ] Deleting a team with submissions returns 409.

#### Out of scope
- Individual adjustments (ASG-11).
- Team formation changes (ASG-05).

### ASG-11: Team grading with individual adjustment

- Parent: Assignments and teams
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: ASG-10

#### Summary
The instructor grades a team once and can adjust the mark of each member with a reason. Each student sees their own final mark.

#### Background
A team mark is stored on the submission (ASG-08). The adjustment is a positive or negative number added for one student. The final mark is the team mark plus the adjustment, kept between 0 and `max_marks`. Put this rule in one shared function and use it everywhere a mark is shown, including individual assignments (adjustment 0). The late penalty is not part of this formula.

Look at `shared/src/util/grading.ts` and `tests/shared/grading.test.ts` for the pattern, and at an earlier migration for a new table.

#### What to build
Backend
1. `AssignmentAdjustmentEntity` in `backend/src/schemas/assignment_adjustments.ts` (table `assignment_adjustments`): `submission_id`, `student_id`, `adjustment` (real), `reason` (text, nullable). Suggested: composite primary key of `submission_id` and `student_id`, foreign keys with `ON DELETE CASCADE`. Register it and add a migration with `down()`.
2. `PUT /api/assignments/:id/submissions/:submissionId/adjustments` (admin) with `{ adjustments: [{ student_id, adjustment, reason }] }`. Replace the stored set. 400 if a `student_id` is not in the submission's team. Suggested: an adjustment of 0 deletes the row, and a non-zero adjustment needs a reason. Do not reject large adjustments; the function clamps them.
3. Student routes return the student's own final mark. Suggested: also return the team mark, their own adjustment and reason, never a teammate's.

Shared
4. `shared/src/util/final-mark.ts`, exported from the util index. Suggested: `finalMark(teamMark, adjustment, maxMarks)` returns `null` for an ungraded team and otherwise `min(maxMarks, max(0, teamMark + adjustment))` rounded to 2 decimals. Add the adjustment type.

Frontend
5. On the submissions page (ASG-08), for team rows: one team mark input, then one row per member with adjustment, reason and the live final mark from `finalMark`. One Save button. Show final marks everywhere else too.
6. Student detail page: show the final mark.

#### Edge cases and things to watch
- Members may change after grading. List current members only, and tell the instructor to finish teams first.
- A later change to `max_marks` changes the clamp, because the function runs at read time.
- Floating point: round once, in the function.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`
- `npm run migrate:run`, `npm run migrate:revert`, `npm run migrate:run`
- `tests/shared/final-mark.test.ts`: positive, negative, above max, below zero, ungraded.
- Backend tests: the adjustments route, wrong team member, student sees only their own.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Unit tests for positive, negative, and out-of-range adjustments.
- [ ] Screenshot in the PR.
- [ ] A student never sees a teammate's adjustment.

#### Out of scope
- Gradebook totals (REP-05).
- Penalty deduction.

### ASG-12: End-to-end test for assignments

- Parent: Assignments and teams
- Labels: `test`, `medium`
- Size: M (2 points)
- Blocked by: ASG-11, AUTH-11

#### Summary
Add one end-to-end test that covers the whole assignment flow in a real browser: instructor creates a team assignment, a student submits, the instructor grades with an adjustment, and the student sees the final mark.

#### Background
End-to-end tests use Playwright and live in `tests/e2e/`. `npm run test:e2e` starts a throwaway backend and frontend on e2e-only ports (`tests/e2e/playwright.config.ts`), so it never touches your dev database. The instructor is logged in once for all tests (`global-setup.ts`). Students need their own browser context without that login, like `publicPage` in `tests/e2e/helpers.ts`, signed in through the test-only route from AUTH-11.

`tests/e2e/exams.spec.ts` is the best example: `test.describe.serial`, shared state between steps, a `datetime-local` helper, and fake students with rolls reserved for one spec.

#### What to build
1. Add `tests/e2e/assignments.spec.ts`. Suggested: reserve rolls `5001` and `5002` in section A2 and say so in a comment, as other specs do.
2. Set up through API helpers (add them to `tests/e2e/helpers.ts`, like `seedStudent`): two students and a team of both.
3. Steps, in a serial describe:
   - Instructor opens `/assignments` and creates a team assignment with a future due date, using the form.
   - Student 5001, in a separate context, opens the assignment and submits a link such as `https://example.com/repo`.
   - Instructor opens the submissions page, enters a team mark and an adjustment with a reason for 5001.
   - Student 5001 sees the final mark. Suggested: team mark 8 of 10, adjustment -1, final 7. Also check that 5002 sees 8.
4. Use a unique assignment title. All specs share one database.

#### Edge cases and things to watch
- Wait for page content with `expect(...).toBeVisible()`, never fixed sleeps.
- Close the extra browser context at the end.
- The due date must be in the future, or the submission is late.

#### How to test
- `npm run test:e2e`
- One file: `npx playwright test --config tests/e2e/playwright.config.ts assignments.spec.ts`
- Run twice in a row. The database is reset on each start, so both runs must pass.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Passes with `npm run test:e2e`.
- [ ] Uses fake students only.

#### Out of scope
- Late policy and file upload scenarios.
- New product behaviour. If you find a bug, report it in the issue that owns it.

---

## EPIC: Course content and calendar

Students find lab material, setup guides and important dates in one place. Today the course plan lives in slides and chat messages. This epic puts the curriculum, the links students need and the dates that matter into the portal.

The instructor benefits because content and dates are edited once and every section sees the same thing. Students benefit because they can check what the current lab covers, find a setup guide, and see deadlines and exam windows on one calendar, including on a phone.

Sub-issues in the suggested working order:

- CONT-01: Labs and materials schema
- CONT-02: Seed the curriculum
- CONT-03: Manage course content
- CONT-06: Calendar events
- CONT-04: Curriculum page for students
- CONT-05: Resource library page
- CONT-07: Calendar page
- CONT-08: Calendar export (.ics)

Read docs/github-issues.md before you pick an issue. It explains how to claim an issue, name your branch, handle database migrations and what the definition of done is.

### CONT-01: Labs and materials schema

- Parent: Course content and calendar
- Labels: `backend`, `medium`
- Size: M (2 points)
- Blocked by: TERM-01

#### Summary
Add two database tables: `labs` (one row per lab in a semester) and `materials` (links such as slides or setup guides). Nothing reads them yet, so this PR is safe to merge on its own. CONT-02 to CONT-05 build on it.

#### Background
A migration is a small TypeScript file that changes the database schema (`up()`) and knows how to undo the change (`down()`). The app runs all pending migrations at start-up (`createDb()` in `backend/src/db.ts`). Entities in `backend/src/schemas/` describe the same tables to TypeORM, so the entity and the migration must agree.

Look at `backend/src/schemas/exam_submissions.ts` for an entity with foreign keys and a `@Unique`, and at `backend/src/migrations/1796428800000-InitialSchema.ts` for hand-written `CREATE TABLE` SQL. Timestamps in this repo are stored as ISO text, not as a date type.

A foreign key makes the database refuse a row that points at something that does not exist. A unique constraint makes it refuse duplicates. You will use both, and the seed script in CONT-02 relies on the unique constraint to stay idempotent.

The `semesters` table comes from TERM-01 and does not exist on `master` yet. Check which file TERM-01 added under `backend/src/schemas/` before you write the relation.

#### What to build
Backend
1. Add `LabEntity` in `backend/src/schemas/labs.ts` for table `labs`: `id` (integer, auto), `semester_id` (integer, foreign key to `semesters`, not null), `phase` (text, not null), `number` (integer, not null), `title` (text, not null), `topics` (text, markdown, not null), `week` (integer).
2. Add `MaterialEntity` in `backend/src/schemas/materials.ts` for table `materials`: `id`, `lab_id` (integer, nullable, foreign key to `labs`), `category` (text, not null), `title` (text, not null), `url` (text, not null), `position` (integer, not null).
3. A material with `lab_id` null belongs to the general resource library (CONT-05). Write that in a comment on the column.
4. Register both entities in `backend/src/schemas/index.ts` (the export list and the `entities` array).
5. Create the migration with `npm run migrate:create -- src/migrations/AddLabsAndMaterials`. Write `up()` (create `labs`, then `materials`) and `down()` (drop `materials`, then `labs`, because of the foreign key).

Shared
6. Add `Lab` and `Material` interfaces in a new `shared/src/types/content.ts` and export it from `shared/src/types/index.ts`. Copy the comment style of `shared/src/types/exam.ts` ("Row of the exams table").

Suggested defaults (write your choices in the PR description):
- `phase` is plain text such as `Phase 1: Development Foundations`. The syllabus changes every semester, so a free text value is easier than a fixed list.
- Unique on `semester_id` and `number`, so a semester cannot have two "Lab 3".
- `topics` defaults to an empty string. `week` is nullable, meaning "not scheduled yet".
- `position` orders materials inside one lab, or inside the general library when `lab_id` is null.

#### Edge cases and things to watch
- Run the migration on a database that already has data, not only on an empty one. These are new tables, so existing rows are not touched, but the migration must still run after TERM-01's.
- Rebase right before merge. If another migration with a later timestamp landed, recreate yours so it runs last.
- `down()` must leave the database as it was. Test `migrate:revert`, then `migrate:run` again.
- Do not put the markdown rendering or any route in this PR.

#### How to test
- Work on a copy so your dev data stays safe: `cp backend/data.sqlite /tmp/cont01.sqlite` (skip if the file does not exist), then `DB_PATH=/tmp/cont01.sqlite npm run migrate:run`, `npm run migrate:show`, `npm run migrate:revert`, `npm run migrate:run` with the same `DB_PATH`.
- Optionally run `npm run migrate:generate -- src/migrations/Check` after migrating. If it reports changes, the entity and your migration disagree. Delete the generated file afterwards.
- Add tests in `tests/backend/db.test.ts`: a material with `lab_id` null can be inserted, a material with an unknown `lab_id` is rejected (`FOREIGN KEY`), and two labs with the same `semester_id` and `number` are rejected (`UNIQUE`). Use `insertRow` from `tests/backend/helpers.ts`.
- Run `npm run typecheck` and `npm test`.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Migration runs and reverts cleanly.
- [ ] Both entities are registered and `npm run typecheck` passes.
- [ ] Tests show the foreign key and the unique constraint work, and that a material can have no lab.

#### Out of scope
- Inserting the real curriculum is CONT-02.
- Routes and the instructor page are CONT-03.
- Student pages are CONT-04 and CONT-05.

### CONT-02: Seed the curriculum

- Parent: Course content and calendar
- Labels: `backend`, `easy`
- Size: S (1 point)
- Blocked by: CONT-01

#### Summary
Add a script that fills the `labs` table with Lab 1 to Lab 7, grouped into the four course phases, with their topics. Running it twice must not create duplicates. It gives the curriculum page (CONT-04) real content to show and gives the instructor a starting point to edit.

#### Background
A seed script puts starting data into a database. The existing example is `backend/scripts/seed-demo.ts`, run with `npm run seed:demo` (root `package.json` forwards to `portal-backend`). Read it first. It opens the database with `createDb`, inserts with `.orIgnore()`, and closes the connection.

Idempotent means "safe to run again": the second run changes nothing. `.orIgnore()` only helps when the table has a unique constraint to collide with. CONT-01 gave `labs` a unique pair (`semester_id`, `number`) if you kept the suggested default, which is what makes this work. If you chose differently in CONT-01, use that same key here.

The curriculum text lives in `context.md` at the repository root (Phase 1 to Phase 4, Lab 1 to Lab 7, each with Topics). The labs belong to a semester. TERM-01's migration creates one active semester, so seed into the row with `is_active = 1`.

#### What to build
1. Put the data and the insert logic in `backend/src/util/seed-curriculum.ts` as `seedCurriculum(db: DataSource, semesterId: number)`. A function can be tested; a script that runs on import cannot.
2. Add `backend/scripts/seed-curriculum.ts` as a thin wrapper that mirrors `seed-demo.ts`: resolve `DB_PATH` the same way, call `createDb`, find the active semester, call `seedCurriculum`, print how many labs were inserted, destroy the connection.
3. Add `"seed:curriculum"` to `backend/package.json` and to the root `package.json`, next to `seed:demo`. Add one line to the README next to the `seed:demo` line.
4. Seven labs, `number` 1 to 7. Phase 1 holds Labs 1 and 2, Phase 2 holds Labs 3 and 4, Phase 3 holds Labs 5 and 6, Phase 4 holds Lab 7. Use the titles and phase names from `context.md`.
5. `topics` is markdown: one `- ` bullet per topic from `context.md`. Copy topics only, not "Student Activities".

Suggested defaults:
- Leave `week` null. The instructor sets weeks in CONT-03.
- Do not create materials. This issue is about labs only.
- If there is no active semester, print a clear message and exit with a non-zero code.

#### Edge cases and things to watch
- Re-running must not overwrite titles or topics the instructor edited later in CONT-03. `.orIgnore()` skips existing rows, which is the behaviour we want. Say so in a comment.
- Do not hard-code a semester id. Look up the active semester.
- No real student names or emails anywhere in the data.

#### How to test
- Add `tests/backend/seed-curriculum.test.ts`. Use `createDb(':memory:')` as `tests/backend/db.test.ts` does, find the active semester (for example `db.query('SELECT id FROM semesters WHERE is_active = 1')`), call `seedCurriculum` twice, and assert there are exactly 7 labs and 4 distinct phases.
- Manually: `npm run seed:curriculum` twice against a copy of the database (see `DB_PATH` in the CONT-01 steps) and count rows with `sqlite3`, or check through the test.
- Run `npm run typecheck` and `npm test`.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Script is idempotent. Test it or describe how you checked.
- [ ] After one run there are 7 labs in 4 phases for the active semester.

#### Out of scope
- Editing labs in the browser is CONT-03.
- Showing them to students is CONT-04.

### CONT-03: Manage course content

- Parent: Course content and calendar
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: CONT-01

#### Summary
The instructor can edit each lab's title, week and topics, and manage the links (materials) that go with a lab or with the general resource library. Signed-in users can read all of it. CONT-04 and CONT-05 show this content to students.

#### Background
Routes in this repo are one file per route under `backend/src/routes/<area>/`, registered in `backend/src/app.ts`. Copy the pattern from `backend/src/routes/students/update.ts` (Joi validation, `toId`, 404 when nothing matched) and `backend/src/routes/students/remove.ts` (delete answering `{ deleted: true }`). Every response goes through `createReply`, which wraps data as `{ success, data, error }`.

`requireAdmin` in `backend/src/middleware/auth.ts` guards instructor routes. Read routes need a guard that accepts any signed-in role. After AUTH-01 the request has `req.user.role` (`'admin'`, `'student'` or `null`), so add a small `requireSignedIn` next to `requireAdmin` that returns 401 `Not authenticated` when the role is null. If someone already added an equivalent on `master`, reuse it.

The frontend pattern to copy is `frontend/src/pages/ExamsPage.tsx` (form, list, error text) and `StudentsPage.tsx` (a `<dialog>` for confirming a delete). `react-markdown` is already installed and is used in `ExamPage.tsx`. It does not render raw HTML, so topics cannot inject scripts.

Why https only: a material URL is shown as a link to every student. A value such as `javascript:...` would run code when clicked, so the server must refuse anything that is not `https`.

#### What to build
Backend (new routes need tests and an entry in `app.ts`)
1. `GET /api/labs` (any signed-in user): labs of a semester ordered by `number`, each with its `materials` ordered by `position`. Optional `?semester_id=`, default the active semester. Suggested response item: `Lab & { materials: Material[] }`, exported from `shared/src/types/content.ts` as `LabWithMaterials`.
2. `GET /api/materials` (any signed-in user): general library materials only (`lab_id` null), ordered by `position`.
3. `PUT /api/labs/:id` (admin): body `{ title, week, topics }`. Validate with Joi: `title` non-empty string, `week` integer from 1 to 52 or null, `topics` string (may be empty). Return the updated lab. 404 `Lab not found`.
4. `POST /api/materials` (admin): body `{ lab_id, category, title, url }`, `lab_id` may be null. `url` must be a valid `https` URL (Joi: `Joi.string().uri({ scheme: ['https'] })`), with message such as `url must start with https://`. New material gets `position` = last position in its group plus one. 201 with the material. 400 if `lab_id` does not exist.
5. `PUT /api/materials/:id` (admin): body `{ category, title, url }`, same validation. 404 `Material not found`.
6. `DELETE /api/materials/:id` (admin): returns `{ deleted: true }`, 404 `Material not found`.
7. `PUT /api/materials/order` (admin): body `{ lab_id, material_ids }`. `material_ids` must be exactly the ids of that group (same set, no extras), otherwise 400. Write positions 0, 1, 2... in a transaction. Register this route before any `/materials/:id` route, as `app.ts` already does for exams.

Frontend
8. New page `frontend/src/pages/CourseContentPage.tsx`, route `/content` guarded like the other instructor pages, nav link "Course content" in `Nav.tsx`.
9. Per lab: edit title, week and topics (a textarea is enough) with a Save button. Per lab and for the general library: list materials, add one (category, title, https url), remove one (in-page `<dialog>` confirmation), and move up or down. Up and down buttons are enough, no drag-and-drop library.
10. Show loading, error and empty states (empty labs: "No labs yet. Run the seed script from CONT-02"). Add API functions and types to `frontend/src/api.ts` and `shared/src/types/content.ts`.

#### Edge cases and things to watch
- Validate on the server even though the form also checks. Never trust the browser.
- Render material links with `target="_blank"` and `rel="noopener noreferrer"`.
- Creating or deleting labs is not part of this issue. Labs come from the seed (CONT-02).
- Reorder with a stale list (someone added a material meanwhile) must fail with 400, not silently drop items.
- Look at the `ponytail` comment in `remove.ts` about transactions on the shared SQLite connection. A rare admin action is fine.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`.
- Add `tests/backend/routes/content.test.ts`: for every route test not signed in (401), student and admin. For the student session use the test sign-in added by AUTH-11 if it is merged; otherwise ask in the issue comments which helper to use. Cover `http://` and `javascript:` urls rejected, reorder with a wrong id set, and delete.
- Add the new tables to the list cleared in `useTestApp()` in `tests/backend/helpers.ts` (materials before labs).
- Optional: `tests/e2e/content.spec.ts` that edits a lab title and adds a material.
- Manually: log in as instructor, open Course content, edit a lab, add a material, reload the page and check it stayed.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Tests for each route and each role.
- [ ] Screenshot in the PR.
- [ ] `http://` and non-URL values are rejected by the API with a 400.

#### Out of scope
- Showing the content to students is CONT-04 and CONT-05.
- Creating or deleting labs, or changing phases.
- The seed data is CONT-02.

### CONT-04: Curriculum page for students

- Parent: Course content and calendar
- Labels: `frontend`, `medium`
- Size: M (2 points)
- Blocked by: CONT-03, AUTH-10

#### Summary
A page where students see the whole course: phases, the labs in each phase, their topics and their materials, with the lab for the current week highlighted. It must be readable on a phone, because students will open it from their phones during lab.

#### Background
This is a frontend-only issue. It reads `GET /api/labs` from CONT-03, which returns labs with their materials. Read the exact response type in `shared/src/types/content.ts` on `master` and add the API function in `frontend/src/api.ts`, following `getExams`.

Pages and routes are wired in `frontend/src/App.tsx`. After AUTH-10 routes are wrapped in a role guard and the student nav lives in `frontend/src/components/Nav.tsx`. Copy whatever pattern is there. Topics are markdown. Render them with `react-markdown`, as `frontend/src/pages/ExamPage.tsx` does.

The CSS already has a small-screen rule at `max-width: 860px` in `frontend/src/styles.css`. Reuse the existing `.page` and `.card` classes before adding new ones.

#### What to build
1. New `frontend/src/pages/CurriculumPage.tsx`, route `/curriculum`, nav link "Curriculum" in the student nav. Suggested: instructors may open it too and get the link as well. Say what you chose in the PR.
2. Group labs by `phase`, in the order phases first appear when labs are sorted by `number`. Inside a phase show each lab as "Lab N: title", its week, its topics as markdown, and its materials as links (new tab, `rel="noopener noreferrer"`).
3. Highlight the lab for the current week. The highlight needs more than colour: add a visible text label such as "This week".
4. Loading, error and empty states (no labs yet: a short message).
5. Mobile layout: one column, no horizontal scroll, tap targets at least 44px high like the nav links.

Decision needed (ask in the issue comments before you start step 3): the source does not say how the app knows the current week. `labs.week` is a week number, and the semesters table from TERM-01 has no start date. Suggested: ask the instructor to approve adding a nullable `start_date` to semesters (through a small backend change in this PR or a separate issue), and write a pure function `currentWeek(weekOneStart, now)` in `shared/src/util/` with tests in `tests/shared/`. Until the date exists, highlight nothing rather than guess.

#### Edge cases and things to watch
- A lab with no week is never highlighted. Two labs in the same week are both highlighted.
- Do not render markdown with raw HTML enabled.
- A material url comes from the database. The API only allows `https` (CONT-03), but still use it only inside an `<a href>`.
- Time zone: compute the current week from the browser's local date, as the rest of the app does.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`.
- Manually: run `npm run seed:curriculum` (CONT-02), sign in as a student, open `/curriculum`, then open browser dev tools, choose a 375px wide device and check there is no sideways scrolling.
- Add `tests/e2e/curriculum.spec.ts` that opens the page and checks one lab heading is visible. Use unique titles, since all e2e specs share one database.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Readable on a phone screen. Screenshot at mobile width.
- [ ] The current week's lab is highlighted with colour and a text label.
- [ ] Loading, error and empty states are handled.

#### Out of scope
- Editing content is CONT-03.
- The general resource library is CONT-05.

### CONT-05: Resource library page

- Parent: Course content and calendar
- Labels: `frontend`, `easy`
- Size: S (1 point)
- Blocked by: CONT-03, AUTH-10

#### Summary
A resource library page: setup guides and links that are not tied to one lab, grouped by category, with a text box to filter them. Both students and the instructor can open it.

#### Background
This is frontend-only. It reads `GET /api/materials` from CONT-03, which returns materials with `lab_id` null (see `shared/src/types/content.ts`). Add the API function in `frontend/src/api.ts`, following `getExams`. Routes and navs are in `frontend/src/App.tsx` and `frontend/src/components/Nav.tsx`. Copy the pattern left by AUTH-10 for guarding a route for both roles.

Filtering here means narrowing a list that is already loaded in the browser. No new API is needed.

#### What to build
1. New `frontend/src/pages/ResourcesPage.tsx`, route `/resources`, allowed for both roles, nav link "Resources" in the student nav and the instructor nav.
2. Group materials by `category` (for example Laravel, Docker, Nginx, CI/CD). Suggested: show categories in the order they first appear when sorted by `position`.
3. A text input (`type="search"`, with a visible label or `aria-label`) that filters by title or category, ignoring case.
4. Each material is a link with its title, opened in a new tab with `rel="noopener noreferrer"`. Suggested: show the host name (for example `docs.docker.com`) in small text so students know where the link goes.
5. States: loading, error, "No resources yet", and "No resources match your search".

#### Edge cases and things to watch
- Trim the filter text. An empty filter shows everything.
- Hide a category when none of its items match.
- Use the existing `.page`, `.card` and `.list` classes and the theme variables so dark mode works.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`.
- Manually: as instructor add two materials in different categories on the Course content page (CONT-03), then open `/resources` as a student and filter.
- Optional: `tests/e2e/resources.spec.ts`. Create materials through the API with the logged-in admin request, use unique titles, and check that typing in the filter hides the other one.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Screenshot in the PR.
- [ ] The filter works on title and category, and empty results show a message.
- [ ] The nav link is visible to both roles.

#### Out of scope
- Adding or editing materials is CONT-03.
- Lab-specific materials show on the curriculum page (CONT-04).

### CONT-06: Calendar events

- Parent: Course content and calendar
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: TERM-03

#### Summary
The instructor can create, edit and delete calendar events such as lab days, deadlines and exam dates, for one section or for all sections. This is the data that the student calendar (CONT-07) will show.

#### Background
This issue adds a table, admin-only routes and a simple instructor list page. Copy the structure of exams: `backend/src/routes/exams/create.ts` validates with Joi (`isoDate()`, `convert: false`), stores times as UTC ISO strings with `new Date(x).toISOString()`, and answers 400 with a specific message. Copy `students/update.ts` and `students/remove.ts` for update and delete. `frontend/src/pages/ExamsPage.tsx` shows how the datetime inputs are converted (`toIso`), and exports `fmtDateTime`.

`kind` is one of four fixed values. `shared/src/util/sections.ts` shows the pattern for a fixed list used on both sides: a `const` array plus a type. Do the same for the kinds.

The `semesters` and `sections` tables come from TERM-01 and TERM-03. `section_id` null means the event is for every section.

#### What to build
Backend and shared
1. Add `CALENDAR_EVENT_KINDS = ['lab', 'deadline', 'exam', 'other'] as const` and the `CalendarEventKind` type in `shared/src/util/`, plus the `CalendarEvent` and input types in `shared/src/types/`.
2. Add `CalendarEventEntity` (`calendar_events`): `id`, `semester_id`, `section_id` (nullable), `title`, `starts_at`, `ends_at` (ISO text), `kind`. Register it in `backend/src/schemas/index.ts`. Add the migration (`npm run migrate:create -- src/migrations/AddCalendarEvents`) with a working `down()`. Use the same `CHECK` style as `sessions.status` for `kind`.
3. Routes, all admin only, one file each under `backend/src/routes/calendar-events/`:
   - `GET /api/calendar-events` with optional `?semester_id=` (default active), ordered by `starts_at`.
   - `POST /api/calendar-events` returns 201 with the event.
   - `PUT /api/calendar-events/:id` returns the event, 404 `Event not found`.
   - `DELETE /api/calendar-events/:id` returns `{ deleted: true }`, 404 `Event not found`.
4. Validation errors are 400 with a clear message: bad `kind`, bad dates (`starts_at must be an ISO 8601 date-time`), empty title, and a `section_id` that is not a section of the event's semester.

Frontend
5. New page `frontend/src/pages/CalendarEventsPage.tsx`, route `/calendar-events`, nav link "Calendar events" in the instructor nav.
6. A form (title, kind select, section select with an "All sections" option, start and end `datetime-local`) and a list of events sorted by start with Edit and Delete. Delete asks for confirmation in an in-page `<dialog>`. Show loading, error and empty states.

Suggested (write your choices in the PR):
- New events always go into the active semester. The semester cannot be changed on update.
- `ends_at` is required and may equal `starts_at`, so a deadline can be a single moment. Error: `ends_at must not be before starts_at`.
- Title up to 200 characters.
- The list needs section names. If no route on `master` lists sections, add `GET /api/sections` (signed-in users) in this PR.

#### Edge cases and things to watch
- Times are stored in UTC and shown in the browser's local time. When you fill the edit form from a stored value, convert back to local time, or the event shifts by the time zone offset on every save.
- Only the instructor changes events. A student must get 401 or 403.
- Never edit an already merged migration.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`, then `npm run migrate:run` and `npm run migrate:revert` on a copy of the database (see the CONT-01 steps).
- Add `tests/backend/routes/calendar-events.test.ts` with one test group per route. Include not signed in, an invalid kind, a section from another semester, and 404s. Add `CalendarEventEntity` to the cleared tables in `useTestApp()`, but do not clear semesters or sections.
- Optional: `tests/e2e/calendar-events.spec.ts` that creates and deletes an event through the page.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Tests for each route.
- [ ] Screenshot in the PR.
- [ ] Migration runs and reverts cleanly.

#### Out of scope
- The student calendar view is CONT-07.
- Assignment deadlines and exam windows appear in the calendar automatically. Do not create events for them (CONT-07).
- Exporting is CONT-08.

### CONT-07: Calendar page

- Parent: Course content and calendar
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: CONT-06, ASG-02, TERM-07, AUTH-10

#### Summary
A calendar page that shows lab days, deadlines and exam windows in one place, as a month grid on large screens and a list on small ones. The data comes from one endpoint that combines the events the instructor created with assignment due dates and exam windows.

#### Background
There are three sources of dates: `calendar_events` (CONT-06), assignments with a `due_at` (ASG-01, ASG-02) and exams with `starts_at` and `ends_at` (`backend/src/schemas/exams.ts`, with `semester_id` from TERM-07). The feed reads all three when asked. It must not copy assignments or exams into `calendar_events`, because then edits to an exam would leave a stale copy.

Old exams can have null `starts_at` or `ends_at` (see the comment on `ExamEntity`). Skip them, since they have no date to show.

Today `req.user` says nothing about a section. After AUTH-06, `GET /api/me` returns the student's section. Find the student's section the way `/api/me` does and map it to a row in `sections` (by semester and name, or through the enrollment if TERM-05 is merged). Check `master`.

Stored times are ISO strings in UTC. Compare real dates, not text with different formats: normalise with `new Date(x).toISOString()` first.

#### What to build
Backend and shared
1. `GET /api/calendar?from=&to=` for any signed-in user. `from` and `to` are required ISO 8601 date-times. 400 if missing, invalid, `from` not before `to`, or the range is longer than 366 days (Suggested limit). Optional `semester_id`, default active.
2. Build the feed in a function in `backend/src/util/calendar-feed.ts` so CONT-08 can reuse it. It returns items that overlap the range (`starts_at < to` and `ends_at >= from`) from:
   - events where `section_id` is null or the user's section,
   - assignment due dates (start and end both `due_at`, kind `deadline`),
   - exam windows (kind `exam`).
3. Suggested item shape in `shared/src/types/`: `{ id: string, source: 'event' | 'assignment' | 'exam', kind, title, starts_at, ends_at }`, with ids like `event-3`, `assignment-5`, `exam-2` so they never collide. Sort by `starts_at`, then title.
4. For an instructor there is no section. Suggested: accept an optional `section_id` and otherwise return events of all sections.

Frontend
5. New page `frontend/src/pages/CalendarPage.tsx`, route `/calendar`, nav link "Calendar" for both roles.
6. Month view built with CSS grid (7 columns), previous, next and today buttons, and the month name. No calendar library and no new dependency. Suggested: weeks start on Sunday.
7. Each item shows its time, title and a text label for the kind (Lab, Deadline, Exam, Other), plus a colour per kind. Colour must never be the only signal. Check contrast in both themes using the existing CSS variables.
8. A list view of the same items for small screens. Suggested: a toggle between Month and List, defaulting to List when `window.matchMedia('(max-width: 860px)')` matches.
9. Loading, empty and error states. Request the visible range whenever the month changes.

#### Edge cases and things to watch
- Group days using the browser's local time, not UTC. Suggested: an item that spans days appears on its start day, with its end shown in the text.
- A student must not see another section's events. Test it.
- If the user clicks Next twice quickly, ignore the slower earlier response so the page does not show the wrong month.
- The exam feed returns exam windows for the semester, not per section, because exams have no section.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`.
- Add `tests/backend/routes/calendar.test.ts`: one item from each source in the same range, an item outside the range excluded, a student not seeing another section's event, an exam with null dates skipped, 400 for a bad range, 401 when not signed in.
- Manually: create an event, an assignment and an exam in the same week, then open `/calendar` in desktop and phone widths.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Backend test with one item from each source.
- [ ] Screenshots of month and list views.
- [ ] Every kind has a text label as well as a colour.

#### Out of scope
- Managing manual events is CONT-06.
- The `.ics` download is CONT-08.

### CONT-08: Calendar export (.ics)

- Parent: Course content and calendar
- Labels: `backend`, `frontend`, `easy`
- Size: S (1 point)
- Blocked by: CONT-07

#### Summary
Let a student download the calendar as an `.ics` file and import it into Google Calendar, Apple Calendar or Outlook. The file contains the same items as the calendar page.

#### Background
iCalendar (RFC 5545) is a plain text format. A file is a `VCALENDAR` wrapper with one `VEVENT` per item. You write it by hand, with no library. The rules that matter:
- Every line ends with CRLF (`\r\n`).
- Dates in UTC look like `20261205T100000Z`. Convert from the ISO string by removing `-` and `:` and the milliseconds.
- In text values, escape backslash, semicolon, comma and newline as `\\`, `\;`, `\,` and `\n`.
- Lines longer than 75 bytes should be folded: break the line and start the next one with a single space.

The feed function from CONT-07 (`backend/src/util/calendar-feed.ts`) already builds the items. Reuse it, do not write a second query. Other download routes, such as `backend/src/routes/sessions/export.ts`, set `Content-Type` and `Content-Disposition` and call `res.send`. The frontend links to them with `<a href="..." download>` (see `ExamsPage.tsx`).

The endpoint needs a session cookie, so this is a one-time download. It cannot be used as a live "subscribe by URL" feed in a calendar app, because those apps send no cookie. A subscription link with a secret token is not part of this issue.

#### What to build
Backend
1. `GET /api/calendar.ics` for any signed-in user. Respond with `Content-Type: text/calendar; charset=utf-8` and `Content-Disposition: attachment; filename="calendar.ics"`. Not signed in answers the usual 401 JSON.
2. Header lines: `BEGIN:VCALENDAR`, `VERSION:2.0`, `PRODID:-//CSE 3100//Student Portal//EN`, `CALSCALE:GREGORIAN`. Footer `END:VCALENDAR`.
3. One `VEVENT` per item with `UID`, `DTSTAMP`, `DTSTART`, `DTEND`, `SUMMARY` and `CATEGORIES` (the kind).
4. Suggested: optional `from` and `to` like `GET /api/calendar`, defaulting to the whole active semester. UID: the item id plus a fixed suffix, for example `exam-2@student-portal`, so importing again updates instead of duplicating.

Frontend
5. An "Add to my calendar" link on `frontend/src/pages/CalendarPage.tsx` pointing at `/api/calendar.ics` with `download`.

#### Edge cases and things to watch
- Escape titles. A title with a comma or semicolon breaks the file if you do not.
- Use UTC times with the `Z` suffix so calendar apps convert to local time themselves.
- The same section rules as CONT-07 apply, so a student does not get another section's events.

#### How to test
- `npm run typecheck`, `npm test`, `npm run test:e2e`.
- Add `tests/backend/routes/calendar-ics.test.ts`: create two items (for example an event and an exam), call the route, and check the body has `BEGIN:VCALENDAR`, exactly two `BEGIN:VEVENT`, `DTSTART` values that match `^\d{8}T\d{6}Z$`, CRLF line endings, and an escaped comma in a title. Check the 401 case too.
- Manually: download the file and import it into a calendar app. Check titles and times, and import it a second time to confirm there are no duplicates.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria
- [ ] Test checks one `VEVENT` per event and valid date formats.
- [ ] The file imports into at least one real calendar app (say which in the PR).

#### Out of scope
- The calendar feed itself is CONT-07.
- A live subscription URL with a secret token.

---

## EPIC: Reporting and gradebook

The instructor needs a clear picture of how each section is doing, and a way to hand final marks to the university. This epic adds section-level numbers, an attendance trend, a list of students who may be falling behind, and a gradebook with downloads.

Instructors benefit directly, because they stop collecting marks from several pages by hand. Students benefit indirectly, because struggling students are noticed earlier.

- REP-03: At-risk rules
- REP-01: Section analytics
- REP-02: Attendance trend chart
- REP-04: At-risk students
- REP-05: Gradebook
- REP-06: Gradebook export (CSV and Excel)
- REP-07: University result system format

Read docs/github-issues.md for the workflow, the labels, the definition of done and the database migration rules before you pick an issue.

### REP-01: Section analytics

- Parent: Reporting and gradebook
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: TERM-08, CP-05

#### Summary

The instructor gets a new Reports page that compares sections side by side: how many students each section has, how well they attend, and how they score in exams and project checkpoints. This replaces eyeballing the per-student dashboard table. The page is also the home for the later reporting issues (REP-02, REP-04), so build it so more panels can be added below the table.

#### Background

Today the only overview is `GET /api/dashboard` in `backend/src/routes/dashboard/get.ts`. It returns one row per student and the frontend (`frontend/src/pages/DashboardPage.tsx`) just prints them. Nothing is averaged per section.

That route is a good pattern to copy. It runs one grouped query per number (`GROUP BY`) and combines the results in memory with `Map`s, instead of running one query per student. Do the same here. With 140 students, one query per student would be slow and is the usual beginner mistake.

An average needs a clear rule for "who counts". Decide the rules below once, write them in a comment where the calculation lives, and state them in the PR description.

- Attendance: each student's attendance percent over the closed sessions of their section in the chosen semester, using the helper from ATT-01 (it already decides what zero sessions means). The section value is the mean of its students.
- Exam score: for each submission, score divided by that exam's max score (see `gradeSubmission` in `shared/src/util/grading.ts`), as a percent. Suggested: average over submissions that exist. A student who did not take an exam is not counted as zero here, so the number matches the gradebook in REP-05, where missing marks stay empty.
- Checkpoint total: for each student, the sum of their marks divided by the checkpoint's max total (CP-01 adds a helper for this), as a percent. Suggested: ungraded cells are skipped, same reason as above.
- If a section has no data for a number, return `null`, not 0. The frontend shows a dash.

Semesters, sections and enrollments come from the TERM issues, so read students through enrollments, not `students.section`.

#### What to build

Shared
1. Add `shared/src/types/report.ts` (to be created, export it from `shared/src/types/index.ts`) with `SectionReportRow`: `section_id`, `section` (name), `student_count`, `avg_attendance_pct`, `avg_exam_pct`, `avg_checkpoint_pct`. The three averages are `number | null`, rounded to one decimal place. Suggested: one decimal.

Backend
2. Add `backend/src/routes/reports/sections.ts` and register it in `backend/src/app.ts` with the other `app.use('/api', ...)` lines. One file per route is the repo pattern.
3. `GET /api/reports/sections?semester_id=`, protected by `requireAdmin`. Validate the query with `joi` like `dashboard/get.ts` does. `semester_id` defaults to the active semester. Unknown or non-numeric id: 400 or 404, Suggested: 404 `Semester not found` for a valid number with no row, 400 for garbage.
4. Success shape: `{ success: true, data: SectionReportRow[], error: null }` through `createReply`. Order by section name. Include sections with zero students (student_count 0, averages null).

Frontend
5. Add `frontend/src/pages/ReportsPage.tsx` (to be created), a route in `frontend/src/App.tsx` inside the same `ProtectedRoute` wrapper as the other instructor pages, and a nav link in `frontend/src/components/Nav.tsx`.
6. Add `api.getSectionReport(semesterId?)` to `frontend/src/api.ts`.
7. Show a table of sections. Clicking a row selects it (highlight it, make it keyboard reachable) and stores `section_id` in page state so panels added later can use it. Clicking it again clears the filter. Show loading, empty ("No sections in this semester yet") and error states.

Tests
8. Add `tests/backend/routes/reports.test.ts` (to be created).

#### Edge cases and things to watch

- Do not divide by zero: a section with students but no closed sessions has no attendance average.
- Count only closed sessions, as ATT-04 does, so a session in progress does not drag everyone down.
- Rounding: round once at the end, not per student.
- Students enrolled in a different semester must not leak in. Filter every query by `semester_id`.
- The numbers must be checked by hand. Pick small data so you can compute the expected averages on paper.
- New tables used by tests must be added to the list that `useTestApp` clears in `tests/backend/helpers.ts`.

#### How to test

- `npm run typecheck`
- `npm test`
- `npm run test:e2e`
- Manual: run `npm run dev`, sign in as the instructor, open Reports, and compare one section's attendance average with the Dashboard rows. Also `curl -b cookies.txt "http://localhost:4000/api/reports/sections"` after logging in with `curl -c cookies.txt`.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria

- [ ] Tests with hand-checked numbers for two sections.
- [ ] Screenshot in the PR.
- [ ] Sections with no data show a dash, not 0%.
- [ ] The page is reachable from the nav and only by the instructor.

#### Out of scope

- The attendance trend chart is REP-02.
- At-risk students are REP-03 and REP-04.
- Per-student numbers across all assessments are the gradebook, REP-05.

### REP-02: Attendance trend chart

- Parent: Reporting and gradebook
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: REP-01

#### Summary

Add a line chart to the Reports page showing, for one section, what percent of students were present in each closed attendance session over time. A dashed line marks the low-attendance threshold so the instructor can see at a glance when a section dips below it.

#### Background

A trend chart needs one data point per closed session: its date and the percent of the section's students who were present. The chart is drawn by hand with inline SVG. SVG is an XML format that browsers draw natively: you write elements such as `<svg viewBox="0 0 600 300">`, `<polyline points="x1,y1 x2,y2 ...">`, `<line>`, and `<text>`, and no library is needed. The course rule is no chart library, so do not add one.

The core job is scaling. Data values (0 to 100 percent, dates) must be converted to pixel positions inside the SVG viewBox. For y: `y = top + (1 - percent / 100) * plotHeight`. For x: spread points evenly by session order (Suggested), or proportionally by date. Even spacing is simpler and reads fine for weekly labs.

The threshold is `LOW_ATTENDANCE_THRESHOLD` from ATT-01. Import it from `portal-shared`; do not type 70 again.

Charts are invisible to screen readers, so the same numbers must also exist as a real table that is hidden visually but still read aloud. There is no `sr-only` class in `frontend/src/styles.css` yet, so add a small one (position absolute, 1px size, clipped), or use `<details>` if you prefer a visible table. State the choice in the PR.

The route should follow the pattern of `backend/src/routes/sessions/list.ts` and `dashboard/get.ts`, and read sessions only when `status = 'closed'`. Note `closeExpiredSessions` in `backend/src/util/active-session.ts`: sessions with a passed `expires_at` are only marked closed lazily when that function runs, so call it first, as the session export route does.

#### What to build

Shared
1. Add `AttendanceTrendPoint` to `shared/src/types/report.ts` (created in REP-01): `session_id`, `date` (ISO date), `name` (session name or null), `present`, `total`, `percent`.

Backend
2. Add `backend/src/routes/reports/attendance-trend.ts`, register it in `backend/src/app.ts`.
3. `GET /api/reports/attendance-trend?section_id=`, admin only, validated with `joi`. `section_id` is required. Missing: 400. Unknown section: 404 `Section not found`.
4. Return one point per closed session of that section, oldest first. `percent` = present divided by students enrolled in the section, rounded to one decimal. Suggested: use the current enrollment count as the denominator and say so in a comment. An empty semester returns `[]`, not an error.

Frontend
5. Add a chart component (for example `frontend/src/components/TrendChart.tsx`, to be created) that takes the points and the threshold.
6. Draw: axes with labels (y: 0, 25, 50, 75, 100 percent; x: session dates, thin them out if crowded), a polyline, a dot per point with a `<title>` tooltip, and a dashed `<line stroke-dasharray="6 4">` at the threshold with a text label.
7. Render it on the Reports page for the section selected in REP-01. If no section is selected, show a prompt to pick one. Show loading, empty ("No closed sessions yet") and error states. Draw nothing but the axes for zero points, and a single dot (no line) for one point.
8. Add the hidden data table with date, session name, present, total and percent.

#### Edge cases and things to watch

- One point must not crash the scaling code (division by zero if you divide by `points.length - 1`).
- Keep the SVG responsive: use `viewBox` and `width: 100%`, not fixed pixel width.
- Do not rely on colour alone; the threshold line is labelled with text.
- Sessions with no students in the section: skip dividing by zero, percent 0 or null (Suggested: skip the point).

#### How to test

- `npm run typecheck`
- `npm test`
- `npm run test:e2e`
- Add backend tests to `tests/backend/routes/reports.test.ts` (created in REP-01).
- Manual: create two or three closed sessions for a section with different attendance, open Reports, select the section, and compare the dots with the hidden table (use the browser inspector or a screen reader).
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria

- [ ] Backend tests for an empty semester and a few sessions.
- [ ] Screenshot in the PR.
- [ ] The chart handles zero points and one point without errors.
- [ ] The threshold line uses `LOW_ATTENDANCE_THRESHOLD`, not a typed number.

#### Out of scope

- The section table is REP-01.
- Listing the at-risk students is REP-04.
- Overriding attendance is ATT-02.

### REP-03: At-risk rules

- Parent: Reporting and gradebook
- Labels: `backend`, `easy`
- Size: S (1 point)
- Blocked by: ATT-01

#### Summary

Add one shared function that decides whether a student is at risk and why. REP-04 uses it to show the list; keeping the rules in one tested function means the page and the API can never disagree.

#### Background

Nothing in the code decides "at risk" today. The closest thing is the 70 percent attendance threshold that ATT-01 adds as `LOW_ATTENDANCE_THRESHOLD` in `shared/src/util/`. Shared code lives in `shared/src` and is imported as `portal-shared` by both the backend and the frontend. Pure functions with no database access are easy to unit test, which is why this issue is small.

Look at `shared/src/util/grading.ts` and `tests/shared/grading.test.ts` for the style to copy: small exported functions, constants next to them, and a plain vitest file.

The function returns reasons rather than a yes or no, so the frontend can show tags such as "Low attendance". An empty array means the student is not at risk.

#### What to build

1. Add `shared/src/util/atRisk.ts` (to be created) and export it from `shared/src/util/index.ts`.
2. Export a reason type, for example `type AtRiskReason = 'low_attendance' | 'low_exam' | 'low_checkpoint'`.
3. Export `getAtRiskReasons(input)` where `input` is `{ attendancePct: number | null; examAvgPct: number | null; checkpointAvgPct: number | null }` and the result is `AtRiskReason[]`. `null` means the student has no data for that number and produces no reason. Suggested: this avoids flagging a student with no exam yet.
4. Rules: attendance below `LOW_ATTENDANCE_THRESHOLD` is `low_attendance`. Exactly at the threshold is not at risk, matching ATT-04.
5. Put the other thresholds in exported constants, for example `AT_RISK_EXAM_PCT` and `AT_RISK_CHECKPOINT_PCT`. The instructor has not chosen values (see the open question). Suggested: use a clearly marked placeholder value and a comment saying it is a placeholder, and make sure the tests import the constants instead of repeating the number, so changing the value later needs no test edits.
6. Add `tests/shared/atRisk.test.ts` (to be created).

#### Edge cases and things to watch

- Boundary values: exactly at a threshold, one below, one above.
- `null` is not the same as 0. A student with 0 percent attendance is at risk; a student with `null` attendance has no data.
- Do not read the database or `fetch` here. Inputs only.
- Order of reasons should be stable (attendance, exam, checkpoint) so tests and the UI are predictable.

#### How to test

- `npm test` (the new tests are in `tests/shared/atRisk.test.ts`)
- `npm run typecheck`
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria

- [ ] Unit tests for each rule and for combinations.
- [ ] Thresholds other than attendance are exported constants.
- [ ] Not at risk returns an empty array.

#### Out of scope

- The route and the list on the Reports page are REP-04.
- Calculating the averages is REP-01 and REP-05.

#### Open question for instructor

what exam and checkpoint averages should count as at risk?

The student must get this answered in the issue comments before starting the exam and checkpoint rules. The attendance rule can be built first.

### REP-04: At-risk students

- Parent: Reporting and gradebook
- Labels: `backend`, `frontend`, `medium`
- Size: M (2 points)
- Blocked by: REP-01, REP-03

#### Summary

Show the instructor a list of students who are at risk in a section, with the reasons as small tags. It uses the rules from REP-03 and the averages logic from REP-01.

#### Background

REP-01 computes section averages; this issue needs the same numbers per student. Do not copy the calculation. Move the per-student attendance, exam and checkpoint percent logic into a function in `backend/src/util/` (for example `backend/src/util/student-averages.ts`, to be created) that REP-01 and this route both call. If REP-01 already did this, reuse it. The same function will help REP-05.

REP-03 provides `getAtRiskReasons` in `shared/src/util/`. It takes the three numbers and returns the reasons. The route runs it for every student and keeps those with a non-empty result.

For the page, copy the layout of `frontend/src/pages/ExamSubmissionsPage.tsx`: a `card` with a `list` of rows. For tags use the existing `chip` class in `frontend/src/styles.css`.

#### What to build

Shared
1. Add `AtRiskStudent` to `shared/src/types/report.ts`: `student_id`, `roll_number`, `name`, `section`, `reasons` (the reason type from REP-03), plus the three percentages so the instructor can see the numbers. Suggested.

Backend
2. Add `backend/src/routes/reports/at-risk.ts` and register it in `backend/src/app.ts`.
3. `GET /api/reports/at-risk?section_id=`, admin only, validated with `joi`. Suggested: `section_id` is required, like REP-02; 400 when missing, 404 `Section not found` when unknown.
4. Return students with at least one reason, sorted by number of reasons (most first), then roll number. An empty list is a normal result.

Frontend
5. Add `api.getAtRisk(sectionId)` to `frontend/src/api.ts`.
6. On the Reports page, show the list for the section selected in REP-01. Each row has roll number, name and one chip per reason with readable text ("Low attendance", "Low exam average", "Low checkpoint average"). Show a prompt when no section is selected, a loading state, an error state, and an empty state ("No students at risk in this section").

#### Edge cases and things to watch

- Students with no data at all must not be flagged just because their numbers are missing (REP-03 treats `null` as no reason).
- Keep reason labels in one place on the frontend so a new reason only needs one edit.
- The list contains personal data. The route must be admin only; add a test for the 401 case.
- Roll numbers are text, so sort them as numbers like the export routes do: `localeCompare(b, undefined, { numeric: true })`.

#### How to test

- `npm run typecheck`
- `npm test`
- `npm run test:e2e`
- Add backend tests to `tests/backend/routes/reports.test.ts`.
- Manual: seed one student with low attendance and confirm the chip appears.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria

- [ ] Backend tests and a screenshot.
- [ ] A student with no data is not listed.
- [ ] Anonymous requests get 401.

#### Out of scope

- Choosing the exam and checkpoint thresholds is the open question in REP-03.
- Emailing or notifying students is not part of this issue.

### REP-05: Gradebook

- Parent: Reporting and gradebook
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: REP-01, ASG-11

#### Summary

Build the gradebook: one wide table with a row per student and a column for attendance, each exam, each checkpoint total and each assignment final mark. The instructor can filter by section and sort by any column. It is the source for the exports in REP-06 and REP-07.

#### Background

A gradebook joins data from many tables that earlier issues created: students and enrollments (TERM issues), attendance, exam submissions, checkpoint marks (CP issues) and assignment marks (ASG issues). Because exams, checkpoints and assignments are created by the instructor, the number of columns changes from semester to semester. The API therefore cannot return a fixed row type. It describes the columns first and then gives each row a value per column.

Missing marks must stay empty (`null`), never 0. A student who has not been graded and a student who scored 0 are different things, and exports must not turn one into the other.

Use the shared functions that already own the rules and do not re-implement them: `gradeSubmission` and the stored `score` for exams, the checkpoint total helper from CP-01, the final-mark function from ASG-11 for assignments (the rule says to use it everywhere marks are shown), and the attendance helper from ATT-01.

Performance matters: 140 students times many columns. Use one grouped query per source (as in `backend/src/routes/dashboard/get.ts`) and build the rows in memory with `Map`s. One query per student per column is too slow.

REP-06 will turn the same data into CSV and Excel, so build the data in a function in `backend/src/util/` (for example `backend/src/util/gradebook.ts`, to be created) that the JSON route and the export routes both call.

#### What to build

Shared
1. Add to `shared/src/types/report.ts`: `GradebookColumn` (`key`, `label`, `kind` of `exam`, `checkpoint` or `assignment`, `max`) and `GradebookRow` (`student_id`, `roll_number`, `name`, `section`, `attendance_pct: number | null`, `marks: Record<string, number | null>` keyed by column key). Suggested shape: `{ columns: GradebookColumn[]; rows: GradebookRow[] }`. Change names if you need to and write the choice in the PR.

Backend
2. Add `backend/src/routes/reports/gradebook.ts` and register it in `backend/src/app.ts`.
3. `GET /api/reports/gradebook?semester_id=&section_id=`, admin only, validated with `joi`. `semester_id` defaults to the active semester; `section_id` is optional (all sections).
4. Rows are sorted by roll number (numeric-aware). Columns are ordered: exams by creation time, checkpoints by `position`, assignments by due date. Suggested.

Frontend
5. Add a gradebook page (for example `frontend/src/pages/GradebookPage.tsx`, to be created), a route and a nav link, and `api.getGradebook(...)`.
6. A wide table with the first two columns (roll number, name) sticky on the left (`position: sticky; left: 0` with a background colour so scrolled cells do not show through) inside a container with horizontal scroll (the `table-wrap` class already sets `overflow-x: auto`).
7. A section filter, and sorting by clicking any column header (toggle ascending and descending; empty values always sort last). Show loading, empty and error states, and a dash for empty cells.

#### Edge cases and things to watch

- Null versus 0 everywhere, including sorting and the frontend display.
- A student enrolled in the semester with no submissions still gets a row.
- Roll numbers are text: sort numerically with `localeCompare(..., { numeric: true })`.
- Keep the sticky columns readable in both the light and dark themes (`Nav.tsx` toggles `data-theme`).
- Do not render 140 rows with heavy per-row components; a plain `<table>` is enough.

#### How to test

- `npm run typecheck`
- `npm test`
- `npm run test:e2e`
- Add tests in `tests/backend/routes/reports.test.ts` with a small fake semester (two sections, a few students, one exam, one checkpoint, one assignment), including a student with no marks.
- Manual: seed 140 fake students (a seed script or a loop in a test), open the page and scroll sideways. Use fake data only.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria

- [ ] Tests with a small fake semester.
- [ ] Works for 140 students. Screenshot in the PR.
- [ ] Missing marks are `null` in the API and empty in the table, never 0.
- [ ] The data is built by one function that REP-06 can reuse.

#### Out of scope

- CSV and Excel downloads are REP-06.
- The university-specific format is REP-07.
- Editing marks from the gradebook is not part of this issue.

### REP-06: Gradebook export (CSV and Excel)

- Parent: Reporting and gradebook
- Labels: `backend`, `frontend`, `medium`
- Size: M (2 points)
- Blocked by: REP-05

#### Summary

Let the instructor download the gradebook as a CSV file and as an Excel file, with the same columns as the gradebook page. The CSV must be safe to open in a spreadsheet program even if a student name starts with a character that spreadsheets treat as a formula.

#### Background

The repo already has two Excel exports to copy: `backend/src/routes/sessions/export.ts` and `backend/src/routes/exams/export.ts`. They use `write-excel-file/node`, build a bold header row, set `Content-Type` and `Content-Disposition: attachment; filename="..."`, and send the buffer. On the frontend, `frontend/src/pages/SessionsPage.tsx` downloads with a plain `<a href="/api/sessions/:id/export" download>` link. Do the same: a link keeps the session cookie, so no `fetch` code is needed.

CSV is plain text: one line per row, fields separated by commas. A field that contains a comma, a double quote or a new line must be wrapped in double quotes, and any double quote inside it must be doubled (`He said "hi"` becomes `"He said ""hi"""`). If you skip this, a name like `Rahman, Alice` shifts every column after it.

Formula injection: a spreadsheet program treats a cell that starts with `=`, `+`, `-` or `@` as a formula. If a student could register the name `=HYPERLINK("http://evil.example","click")`, opening the export could run it on the instructor's machine. The defence required here is to prefix such a text cell with a single quote `'`, which makes the program show it as text.

REP-05 builds the gradebook data in one function. Both new routes must call that function, so the three outputs can never disagree.

#### What to build

Backend
1. Add `backend/src/routes/reports/gradebook-export.ts`, registered in `backend/src/app.ts`. Both routes are admin only and accept the same query as REP-05 (`semester_id`, `section_id`).
2. `GET /api/reports/gradebook.csv`: `Content-Type: text/csv; charset=utf-8` and `Content-Disposition: attachment; filename="gradebook.csv"`. Header row, then one row per student with the same columns as REP-05. Empty marks are empty fields.
3. `GET /api/reports/gradebook.xlsx`: use `write-excel-file`, following the existing export routes. Numbers are written as numbers (`type: Number`), not text. Empty marks are empty cells.
4. Put the CSV escaping in a small function in `backend/src/util/` (for example `backend/src/util/csv.ts`, to be created) so it can be tested alone. Apply the quote prefix only to text cells. Numbers that are negative must not get a prefix. Suggested: also prefix cells starting with a tab or carriage return, as OWASP recommends; mention it in the PR if you do.
5. Suggested: use `\r\n` line endings, and write a UTF-8 byte order mark at the start of the CSV so Excel shows non-English names correctly. Write the choice in the PR.

Frontend
6. On the gradebook page, add two download links ("Download CSV", "Download Excel"). They must include the currently selected `semester_id` and `section_id` in the URL, so the file matches what is on screen.

Tests
7. In `tests/backend/routes/reports.test.ts`, add tests for: escaping of commas, quotes and new lines; a student named `=1+1` coming out as `'=1+1`; Excel response headers; and Excel row count. Use `readXlsx` and `binary` from `tests/backend/helpers.ts`, as `tests/backend/routes/exams.test.ts` does.

#### Edge cases and things to watch

- Do not build the CSV by joining strings without escaping, even for "safe" fields.
- File names must be fixed or built from numbers. Never put a student name or free text in `Content-Disposition`.
- Anonymous requests must get 401.
- A semester with no students still returns a file with just the header.

#### How to test

- `npm run typecheck`
- `npm test`
- `npm run test:e2e`
- Manual: download both files from the page, open the CSV in a text editor and in a spreadsheet program, and check that a student named `=1+1` shows as text.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria

- [ ] Tests for escaping, a name that starts with `=`, and Excel headers and row count.
- [ ] Both downloads respect the section filter.
- [ ] Anonymous requests get 401.

#### Out of scope

- The data itself is REP-05.
- The university format is REP-07.

### REP-07: University result system format

- Parent: Reporting and gradebook
- Labels: `backend`, `frontend`, `medium`
- Size: M (2 points)
- Blocked by: REP-06

#### Summary

Add a third download on the gradebook page that produces a file in exactly the format the university result system accepts, so the instructor can upload final marks without retyping them.

#### Background

Result systems are strict: they usually require specific column names, a fixed column order and a particular number format, and they reject files that differ in small ways. Because of that, this issue cannot start until the instructor attaches a blank template to this issue. Without the template, any column list you write would be a guess, and a wrong guess is worse than no export.

When the template arrives, read it carefully before coding. Note the column headers (spelling and case), the order, whether marks are whole numbers or have decimals, how an empty or absent student is shown, the file type (CSV or Excel), and any header rows above the table. Write these facts in the PR description.

The pieces to reuse are the gradebook data function from REP-05, and the CSV and Excel code from REP-06. The new export is a mapping from gradebook rows to the template's columns, plus a final mark formula if the template needs one. If the template needs a total or grade that the portal does not compute, ask in the issue comments how it should be calculated. Do not invent grading weights.

#### What to build

Backend
1. Add a route (for example `GET /api/reports/gradebook-university.csv` or `.xlsx`, matching the template's file type, to be created) in the same file as the other report exports or a new file under `backend/src/routes/reports/`, registered in `backend/src/app.ts`. Admin only.
2. Produce columns in the template's order, with its exact headers and number format.
3. Suggested: keep the column mapping as one small array in code (header, how to read the value), so a header change is a one-line edit.

Frontend
4. Add a third download option on the gradebook page, labelled clearly, using the same filters as the other downloads.

Tests
5. In `tests/backend/routes/reports.test.ts`, test the header row against the template's headers, the column order, the number format, and the row count.

#### Edge cases and things to watch

- Do not guess columns. If the template is missing or unclear, stop and ask in the issue.
- Number format: decimals separator and the count of decimal places often matter to import tools.
- Empty marks must be handled the way the template says, not left to default.
- The same formula injection rules from REP-06 apply if the file is CSV.
- Do not commit the template if it contains real student data. A blank template is fine to reference in the PR.

#### How to test

- `npm run typecheck`
- `npm test`
- `npm run test:e2e`
- Manual: download the file and open it in the tool the template is meant for, and confirm it opens without any manual fix.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria

- [ ] Output opens in the template's expected tool without changes.
- [ ] Header and column order match the template exactly (a test checks this).

#### Out of scope

- The generic CSV and Excel downloads are REP-06.
- Changing how marks are calculated is outside this issue.

#### Open question for instructor

the university result system's import format is not known yet. The instructor will attach a blank template to this issue. Do not start until it is attached, and do not guess the columns.

The student must wait for the template and get any questions answered in the issue comments before starting.

---

## EPIC: GitHub activity

The instructor needs to follow how each team is working without opening dozens of repositories. This epic connects the portal to GitHub so the instructor sees each team's pull requests and commit counts in one place.

The instructor benefits most, and students benefit because contribution is visible and fair. The work introduces calling an external API safely: a secret token, error handling, rate limits and caching.

- GH-02: GitHub API client
- GH-01: Team repository link
- GH-03: Team pull requests
- GH-04: Commits per member

Read docs/github-issues.md for the workflow, the labels, the definition of done and the database migration rules before you pick an issue.

### GH-01: Team repository link

- Parent: GitHub activity
- Labels: `backend`, `frontend`, `easy`
- Size: S (1 point)
- Blocked by: ASG-05

#### Summary

Let each team record its GitHub repository. The instructor and the team members can set the link, and the server checks it strictly and stores the owner and repository name separately. The later issues in this epic use these values to read pull requests and commits.

#### Background

ASG-04 creates the `teams` table with a nullable `repo_url`, and ASG-05 adds team formation pages and routes. Neither exists in the code yet, so read their branches or merged code first. This issue adds repo handling on top.

Why validate strictly: GH-02 will build GitHub API addresses from the stored owner and repo, for example `https://api.github.com/repos/<owner>/<repo>/pulls`. If a user could store `https://evil.example/...` or a value with `../` in it, the server could be steered to call the wrong address, or the path could be tampered with. Accepting only `https://github.com/<owner>/<repo>` and storing the two parts separately closes that door.

Parse with the built-in `URL` class, not a regular expression on the whole string. Check these separately: the protocol is exactly `https:`, the hostname is exactly `github.com` (so `github.com.evil.example` and `https://github.com@evil.example/a/b` fail; the second has user info), there is no port, query string or fragment, and the path has exactly two segments. Owner letters, digits and hyphens only; repo letters, digits, dots, underscores and hyphens. Suggested: tolerate a trailing slash and a trailing `.git`, and store the cleaned value.

Permissions: the instructor (admin) can set any team's repo. A signed-in, linked student can set it only for the team they belong to. The `requireStudent` middleware from AUTH-07 sets `req.user.student_id`; use it to check team membership.

#### What to build

Backend
1. Add `repo_owner` and `repo_name` (both nullable text) to `teams` with a migration. Create it with `npm run migrate:create -- src/migrations/AddTeamRepoParts`. It must work on a database that already has teams. Suggested: the migration also splits any existing `repo_url` values into the two columns, and leaves the column null if it does not parse. Keep `repo_url` as the cleaned `https://github.com/<owner>/<repo>`.
2. Add a shared parser, for example `parseGithubRepoUrl(input)` in `shared/src/util/` (to be created) returning `{ owner, repo, url }` or `null`. Shared is useful because the frontend can warn before sending. It needs tests in `tests/shared/`.
3. Add a route, Suggested: `PUT /api/teams/:id/repo` with body `{ repo_url }`. Allowed for admin, or a student who is a member of that team. Others: 403. Unknown team: 404. Invalid URL: 400 with a clear message. A `null` or empty `repo_url` clears the three columns. Validate the body with `joi`.
4. Return the updated team, including the repo fields, in the usual `createReply` envelope.

Frontend
5. On the team formation page (from ASG-05), add a repo field per team for the instructor. On the student home page, show the team's repo field with a save button. Show the server's error message and a success state.
6. Update the shared team type so `repo_owner` and `repo_name` are present everywhere teams are used.

#### Edge cases and things to watch

- Case: GitHub names are case-insensitive but keep the case the user typed.
- Look-alike hosts and URLs with credentials must be rejected, and tested.
- A student must not be able to change another team's repo (test this).
- Migration `down()` must work. Test with `npm run migrate:revert`.

#### How to test

- `npm run typecheck`
- `npm test`
- `npm run test:e2e`
- Add tests for the parser in `tests/shared/` and the route in a backend test file, for example `tests/backend/routes/teams.test.ts` (use the existing file if ASG-05 created it).
- Manual: set a repo as the instructor and as a team member, then try `http://github.com/a/b`, `https://github.com.evil.example/a/b` and `https://github.com/a`.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria

- [ ] Tests for valid and invalid URLs.
- [ ] A team member can set the repo only for their own team.
- [ ] Owner and repo are stored in separate columns.
- [ ] The migration runs and reverts cleanly.

#### Out of scope

- Calling the GitHub API is GH-02 and GH-03.
- Student GitHub usernames are GH-04.

### GH-02: GitHub API client

- Parent: GitHub activity
- Labels: `backend`, `medium`
- Size: M (2 points)
- Blocked by: none

#### Summary

Create a small, safe module that talks to the GitHub REST API. Later issues (GH-03, GH-04) use it to read team pull requests and commits. This issue does not add any route or page.

#### Background

The GitHub REST API is plain HTTP that returns JSON. Node has a built-in `fetch`, so no library is needed. The course rule is to not add Octokit, GitHub's official client.

A token is a secret that proves who is calling. Without it, GitHub allows very few requests per hour. With it, the limit is much higher. The token comes from an environment variable named `GITHUB_TOKEN` and must never reach the browser, logs, error messages or tests' output. `backend/.env.example` shows how config is documented in this repo: a placeholder value, never a real secret. Real values go in your own `.env`, which is not committed.

The backend has no GitHub code and no `fetch` calls yet, and there is no `backend/src/util/github.ts` file, so you create it. Look at other files in `backend/src/util/` for the style (small modules that export plain functions).

GitHub signals problems with HTTP statuses:

- 404: the repo does not exist, or it is private and the token cannot see it.
- 401: the token is missing, wrong or expired.
- 403 or 429 with the header `x-ratelimit-remaining: 0`: you have hit the rate limit. The header `x-ratelimit-reset` holds the time (in Unix seconds) when it resets.

GitHub also requires a `User-Agent` header on every request.

#### What to build

1. Create `backend/src/util/github.ts` (to be created). Export one core function, for example `githubGet<T>(path: string): Promise<T>`, that sends `GET https://api.github.com<path>` with headers `Authorization: Bearer <token>`, `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2022-11-28` and a `User-Agent` such as `student-portal`. Suggested: add a 10 second timeout with `AbortSignal.timeout(10000)`.
2. Read `process.env.GITHUB_TOKEN` when the function is called, not when the file is loaded, so tests can set it.
3. Export an error class, for example `GithubError`, with a `code` of `not_found`, `unauthorized`, `rate_limited`, `not_configured` or `upstream`, and a safe message. Rate-limit errors should carry the reset time. Suggested: a missing token throws `not_configured`, because working unauthenticated would silently hit the low limit.
4. Map 404, 401 and rate-limit responses to the right error. Any other non-2xx status maps to `upstream`. A network failure or timeout also maps to `upstream`.
5. If a caller passes path pieces (owner, repo), encode them with `encodeURIComponent` before building the path. Never trust them.
6. Add `GITHUB_TOKEN=` with a placeholder value to `backend/.env.example`. Suggested: a comment line saying a read-only token is enough.
7. Add tests in a new file, for example `tests/backend/github.test.ts` (to be created), with `fetch` mocked (`vi.stubGlobal('fetch', vi.fn())` in vitest). Cover success, 404, 401, rate limit, other failure, and missing token. Check that the mocked fetch received the `Authorization` header.

#### Edge cases and things to watch

- The token must never appear in an error message, in `console.log`, or in anything returned to the client. Do not log request headers. Add a test that the thrown error message does not contain the token.
- Do not follow redirects to other hosts with the token attached. Only call `api.github.com`.
- Do not hard-code owners or repos in this module.
- Do not add a dependency (Octokit or any HTTP library).

#### How to test

- `npm run typecheck`
- `npm test`
- `npm run test:e2e`
- Manual (optional): put your own token in `backend/.env`, write a throwaway script with `tsx` that calls `githubGet('/repos/<some-public-owner>/<repo>')`, and delete it afterwards. Never commit your token.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria

- [ ] Tests with `fetch` mocked for each error case.
- [ ] The token is never logged or returned in an error.
- [ ] `.env.example` has a placeholder and no real value.

#### Out of scope

- Pull request and commit routes are GH-03 and GH-04.
- Saving the team repo is GH-01.
- Caching responses is GH-03.

### GH-03: Team pull requests

- Parent: GitHub activity
- Labels: `backend`, `frontend`, `hard`
- Size: L (3 points)
- Blocked by: GH-01, GH-02

#### Summary

Show the instructor each team's pull requests: how many are open and merged, who opened them, and when the team was last active. This lets the instructor follow team work without opening 70 repositories by hand. Because GitHub limits how often an app may call it, results are cached in server memory for a few minutes.

#### Background

A pull request (PR) is a proposal to merge a branch. GitHub's list endpoint is `GET /repos/{owner}/{repo}/pulls?state=all&per_page=100`. Each item has `number`, `title`, `state`, `created_at`, `merged_at` (null if not merged) and `user.login` (the author). A PR with `state: 'closed'` and `merged_at: null` was closed without merging.

The pieces you build on:

- GH-01 stores `repo_owner` and `repo_name` on each team.
- GH-02 gives you `githubGet` and `GithubError` in `backend/src/util/github.ts`. Use them. Do not call `fetch` directly.
- ASG-05 gives you the instructor team routes and the team list page.

The cache is a `Map` in module memory, keyed by `owner/repo`, storing the data and an expiry time. This is simple and enough for one server process (`ecosystem.config.js` runs a single PM2 app). Its limit is that the cache is empty after a restart and is not shared between processes. Add one short comment next to the cache explaining that limit, because it is a deliberate shortcut. Suggested: five minute lifetime.

#### What to build

Shared
1. Add `GithubPull` to a shared type file (for example `shared/src/types/github.ts`, to be created, exported from `shared/src/types/index.ts`): `number`, `title`, `author`, `state` (`open` or `merged`), `created_at`, `merged_at`, `url`.

Backend
2. Add a cached fetch function in `backend/src/util/github.ts` or a new file next to it (for example `backend/src/util/github-pulls.ts`), which returns the PR list for an owner and repo. Return only open and merged PRs. Drop PRs closed without merging, since the issue asks for open and merged only.
3. Add `backend/src/routes/teams/github-pulls.ts` (or the folder ASG-05 uses) and register it in `backend/src/app.ts`. `GET /api/teams/:id/github/pulls`, admin only. Use `toId` from `backend/src/util/id.ts` for the id.
4. Errors: unknown team 404 `Team not found`; team with no repo 409 `Team has no repository set`; `GithubError` `not_found` 404 `Repository not found or not accessible`; `rate_limited` 429; `unauthorized` or `not_configured` 502 with a generic message; other failures 502. Do not leak the token or raw GitHub messages. These codes are Suggested; write the final choice in the PR.
5. Do not cache errors for long (Suggested: do not cache them at all).
6. Suggested: fetch up to 100 PRs per team and note the limit in a comment. Following the `Link` header for more pages is optional.

Frontend
7. Add `api.getTeamPulls(teamId)` to `frontend/src/api.ts`.
8. Add an instructor page (for example `frontend/src/pages/GithubActivityPage.tsx`, to be created), a route and a nav link. It lists teams (section filter if the team list API supports one) with open count, merged count and last activity (latest of `created_at` and `merged_at`). Suggested: request each team's PRs separately with a small concurrency limit, showing a loading cell per row.
9. Clicking a team shows its PR list: number, title, author, state, dates, link opening in a new tab (`rel="noopener noreferrer"`).
10. A team without a repo shows "No repository set" in the list and the same message on the detail view. Show loading and error states.

#### Edge cases and things to watch

- A student cannot call this route. Add a test for the 401 case.
- Render PR titles as text only. They are written by outsiders. Never use `dangerouslySetInnerHTML`.
- The cache key must be `owner/repo`, so changing a team's repo does not show the old repo's data.
- Two requests for the same repo at the same moment may both miss the cache. That is acceptable here.
- Clean up expired entries, or let them be overwritten, so memory does not grow forever.

#### How to test

- `npm run typecheck`
- `npm test`
- `npm run test:e2e`
- Backend tests in a file such as `tests/backend/routes/github.test.ts` (to be created) with `fetch` mocked, covering: open and merged PRs returned, closed-unmerged dropped, cache hit on the second call (assert `fetch` was called once), no repo 409, and 401 for anonymous.
- Manual: with your own token in `backend/.env` and a team pointing at a small public repo, open the page and reload twice. The second load should be instant.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria

- [ ] Test shows a second call within the cache window does not call GitHub.
- [ ] Screenshot in the PR.
- [ ] Teams without a repository show a clear message.
- [ ] Only admins can read this route.

#### Out of scope

- Commit counts per member are GH-04.
- Saving the repo is GH-01.
- Error handling inside the GitHub client is GH-02.

### GH-04: Commits per member

- Parent: GitHub activity
- Labels: `backend`, `frontend`, `medium`
- Size: M (2 points)
- Blocked by: GH-03

#### Summary

Show how many commits each team member has made, so the instructor can see whether work is shared fairly. Students add their GitHub username in the portal so commits can be matched to them. Commits from people the portal does not know are shown too, not hidden.

#### Background

A commit is one saved change in a repository. GitHub's endpoint is `GET /repos/{owner}/{repo}/commits?per_page=100`. Without a `sha` parameter it reads the default branch, which is what this issue asks for. Each item has `author` (the GitHub account, with `login`) and `commit.author` (the name and email typed into Git). The `author` field is `null` when the commit email is not linked to any GitHub account, which is common for students who have not configured Git. Those commits must still be counted, under their Git name.

A GitHub username can only be matched to a student if the student told the portal their username. AUTH-03 creates the `users` table (not in the code yet) and this issue adds an optional `github_username` column to it. GitHub logins are case-insensitive, so compare in lower case.

Reuse GH-02 (`githubGet`) and the cache from GH-03. Do not call `fetch` directly. The team and member data come from ASG-04 and ASG-05.

#### What to build

Backend
1. Add `github_username` (nullable text) to `users` with a migration (`npm run migrate:create -- src/migrations/AddUserGithubUsername`). It must work on a database that already has users. SQLite makes adding a unique constraint to an existing column awkward, so check duplicates in code instead.
2. Add a route for a signed-in, linked student to save their own username. Suggested: `PUT /api/me/github-username` with `{ github_username }`, using `requireStudent` from AUTH-07. Empty or `null` clears it. Validate with GitHub's rules, Suggested: 1 to 39 characters, letters, digits and single hyphens, not starting or ending with a hyphen. Suggested: reject a username already used by another user with 409.
3. Add `GET /api/teams/:id/github/commits`, admin only, in the same folder as the GH-03 route, registered in `backend/src/app.ts`. It reads commits on the default branch, counts them per GitHub author, and matches authors to team members by `github_username`.
4. Suggested response: `{ members: [{ student_id, roll_number, name, github_username, commits }], unmatched: [{ author, commits }] }`. Every team member is listed even with 0 commits or no username. Authors who match no member (including `author: null` commits, grouped by Git name) go in `unmatched`. Bots appear there as well.
5. Use the same error mapping as GH-03 (no repo 409, 404, 429, 502). Cache with the same helper.
6. Suggested: read up to 5 pages of 100 commits and include `truncated: true` if more exist, so a large repo cannot burn the rate limit.

Shared
7. Add the response types to `shared/src/types/github.ts` (created in GH-03).

Frontend
8. On the student home page, add a field to save the GitHub username with success and error states. Show the server's message.
9. On the team activity page from GH-03, show commits per member next to the PR list. Show a hint such as "No GitHub username set" for members without one, and a separate "Other authors" list for `unmatched`.

#### Edge cases and things to watch

- Commits with a null `author` must not crash the code. Test it.
- Compare usernames in lower case on both sides.
- Never trust the commit author name for matching. Anyone can set any name in Git. Match by `author.login` only.
- A student must be able to change only their own username.
- Render author names as text.

#### How to test

- `npm run typecheck`
- `npm test`
- `npm run test:e2e`
- Backend tests with `fetch` mocked, in `tests/backend/routes/github.test.ts` (created in GH-03) and a route test for saving the username. Include a commit from an unknown author, a commit with `author: null`, a different-case username, and a member with no commits.
- Manual: set a username on a test student, point a team at a small public repo you own, and compare the numbers with `git shortlog -sn`.
- Follow the definition of done in docs/github-issues.md.

#### Acceptance criteria

- [ ] Tests with mocked data, including commits from unknown authors.
- [ ] Students can only change their own GitHub username.
- [ ] Members with no commits or no username are still listed.
- [ ] The migration runs and reverts cleanly.

#### Out of scope

- Pull request lists are GH-03.
- Saving the team repo is GH-01.
- Judging contribution quality from commit counts is not part of this issue.

---

## EPIC: Frontend component tests

Today the frontend is tested only by the Playwright end-to-end tests. They are slow, they need both servers and a database, and when one fails it is hard to tell which part of a page broke. This epic adds component tests that render one page or component in a fake browser (jsdom), replace the API with a mock, and check what the user would see and do. They run in seconds with `npm test`, with no browser and no server.

The instructor benefits from a safety net that catches UI logic bugs early: timers, form parsing, filters, dialogs and keyboard handling. Students learn how to test React with Testing Library and how to mock a dependency. Each page is split so that no more than one student works in a test file, but the pages share the setup from FT-01 and FT-02, so merge those two first.

- FT-01: Component test setup
- FT-02: Shared test helpers and fixtures
- FT-03: Frontend testing guide
- FT-04: API client tests
- FT-05: Select component tests
- FT-06: TimePicker component tests
- FT-07: SessionStats component tests
- FT-08: Nav component tests
- FT-09: LoginPage tests
- FT-10: DashboardPage tests
- FT-11: AttendancePage tests
- FT-12: SessionsPage start and close tests
- FT-13: SessionsPage history tests
- FT-14: StudentsPage roster tests
- FT-15: StudentsPage add and edit tests
- FT-16: StudentsPage delete and bulk import tests
- FT-17: ExamsPage tests
- FT-18: ExamSubmissionsPage tests
- FT-19: ExamPage start screen tests
- FT-20: ExamPage answering and submitting tests
- FT-21: ExamPage timer and autosave tests
- FT-22: ExamPage story tests
- FT-23: App routing and ProtectedRoute tests
- FT-24: Frontend coverage report

Read docs/github-issues.md before you start any sub-issue. It explains how to pick an issue, branch naming, the definition of done and the database migration rules. There are no migrations in this epic.

How the tests are laid out (decided in FT-01, used by every issue below):

- `tests/frontend/pages/<PageName>.test.tsx` for pages. A page with more than one issue uses a suffix, for example `StudentsPage.roster.test.tsx`.
- `tests/frontend/components/<ComponentName>.test.tsx` for components.
- `tests/frontend/api.test.ts` for the API client.
- Shared helpers are in `tests/frontend/helpers.tsx` and `tests/frontend/fixtures.ts`.

Rules that apply to every issue in this epic:

- Tests only. Do not change anything in `frontend/src`, `backend/src` or `shared/src`. If a test shows a bug or an odd behaviour, write a test that documents what the code does today, keep it passing, and tell the instructor in the issue comments. Do not fix it in the same PR.
- Mock the API module. Never call the real backend and never use the real network.
- Fake data only. No real names, roll numbers or emails.
- Prefer queries that match how a user finds things: `getByRole`, then `getByLabelText`, then `getByPlaceholderText`, then `getByText`. Do not use CSS class selectors unless the element has no role, label or text.
- Use `userEvent` for typing and clicking. Do not use fixed `setTimeout` waits. Use `findBy...`, `waitFor` or fake timers.
- No snapshot tests.

### FT-01: Component test setup

- Parent: Frontend component tests
- Labels: `test`, `medium`, `critical`
- Size: M (2 points)
- Blocked by: none

#### Summary
Make `npm test` able to run React component tests next to the existing backend and shared tests. This issue installs the tools, configures a jsdom test environment for `tests/frontend`, and adds one small smoke test that proves it works. Every other issue in this epic builds on it, so please review and merge it first.

#### Background
`vitest.config.mts` at the repo root runs `tests/backend/**` and `tests/shared/**` in the `node` environment, with `tests/backend/setup.ts` as a setup file. That setup file sets the admin credentials for the backend tests and must keep running for backend tests only.

React components need a DOM (`document`, `localStorage`, `HTMLDialogElement`). jsdom is a pure JavaScript implementation of the browser DOM that runs inside Node. Testing Library renders a component into it and gives you queries that find elements the way a user would.

Version notes: the repo uses Vitest 4.1.12, React 18.3 and Node 20 in CI. Check the Vitest 4 documentation before you copy older examples from the internet. In particular, `environmentMatchGlobs` is gone in newer Vitest versions and `test.projects` is the supported way to give different folders different environments. Say in the PR which approach you used and why.

#### What to build
1. Install these as root `devDependencies`: `jsdom`, `@testing-library/react`, `@testing-library/dom`, `@testing-library/user-event` and `@testing-library/jest-dom`. React Testing Library 16 lists `@testing-library/dom` as a peer dependency; if npm tells you something different, follow npm. This issue is the one place in the epic that adds dependencies, and the instructor approves exactly these five. Commit the updated `package-lock.json`, because CI runs `npm ci`.
2. Change `vitest.config.mts` into two projects. Suggested names: `backend` (node environment, includes `tests/backend/**/*.test.ts` and `tests/shared/**/*.test.ts`, keeps `setupFiles: ['tests/backend/setup.ts']`) and `frontend` (jsdom environment, includes `tests/frontend/**/*.test.{ts,tsx}`, uses `tests/frontend/setup.ts`).
3. Make JSX work in the frontend project. The app files use the automatic JSX transform (`"jsx": "react-jsx"` in `frontend/tsconfig.json`), but test files sit under `tests/`, which has its own `tsconfig.json`. Suggested: add `@vitejs/plugin-react` to the frontend project (it is already installed for the frontend). Another option is `esbuild: { jsx: 'automatic' }`.
4. Create `tests/frontend/setup.ts`. It must import `@testing-library/jest-dom/vitest` (adds matchers such as `toBeInTheDocument`) and call `cleanup()` from Testing Library in an `afterEach`. Vitest globals are off in this repo, so Testing Library does not clean up by itself.
5. Update `tests/tsconfig.json` so test files and editors understand the new folder: include `frontend`, add the DOM libs and `"jsx": "react-jsx"`, and add the jest-dom types. `npx tsc -p tests/tsconfig.json --noEmit` should not get worse than it is today. If it already fails before your change, tell the instructor in the issue comments.
6. Add a root script `"test:frontend": "vitest run --project frontend"` in `package.json`. Keep `npm test` running all projects.
7. Add `tests/frontend/setup.test.tsx` with a smoke test: render the real `Select` component from `frontend/src/components/Select.tsx` with two options, check the trigger shows the selected label, open it with `userEvent`, and check the options appear. This proves JSX, the `portal-shared` import, jest-dom matchers and `userEvent` all work. FT-05 will test `Select` in depth in its own file.

#### Edge cases and things to watch
- Backend tests must not change. Run `npm test` before and after and compare the number of backend and shared tests in the PR description.
- The backend setup file must not run for the frontend project, and the other way round.
- If `npm test` is slower by more than a few seconds for the backend part, check that jsdom is only loaded by the frontend project.
- `.github/workflows/ci.yml` already runs `npm test`, so no workflow change is needed. Confirm that CI on your PR runs the frontend test.
- Do not add Vitest globals (`globals: true`) in this issue. The rest of the repo imports `describe`, `it` and `expect` explicitly; keep following that.

#### How to test
- `npm test` passes and shows both projects.
- `npm run test:frontend` runs only the smoke test.
- `npm run typecheck` and `npm run test:e2e` still pass.
- Temporarily break the smoke test (change an expected label) and check it fails, then revert.
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] `npm test` runs backend, shared and frontend tests.
- [ ] `npm run test:frontend` runs only the frontend tests.
- [ ] The smoke test renders a real component and uses `userEvent`.
- [ ] Backend and shared test counts are unchanged.
- [ ] The only new dependencies are the five listed above, and `package-lock.json` is updated.

#### Out of scope
- Helpers and fixtures: FT-02.
- Tests for any real component or page beyond the smoke test.
- Coverage tooling: FT-24.

### FT-02: Shared test helpers and fixtures

- Parent: Frontend component tests
- Labels: `test`, `medium`, `critical`
- Size: M (2 points)
- Blocked by: FT-01

#### Summary
Write the small set of helpers that every page test needs, so that each of the next 20 issues does not invent its own. The helpers render a component inside a router, mock the API, build fake data, and stub the parts of the browser that jsdom does not provide.

#### Background
Most pages call `useParams`, `useNavigate` or `<Link>`, which only work inside a router. Tests use `MemoryRouter` so no real URL is needed.

Pages call the `api` object from `frontend/src/api.ts`. Tests replace it with `vi.mock`. Vitest hoists `vi.mock` to the top of the file it is written in, so the call itself cannot live in a helper. Every test file writes `vi.mock('../../../frontend/src/api')` (adjust the number of `../` to the folder depth) and then uses `vi.mocked(api)` to set return values. Your helper can export a typed shortcut for the second part.

Some pages use browser features that jsdom does not fully provide: `HTMLDialogElement.showModal()` and `close()` (StudentsPage), assigning `window.location.href` (Nav), and timers (`setInterval` in AttendancePage, SessionsPage, SessionStats and ExamPage). Check in your jsdom version which of these are missing or only print a "not implemented" error, and stub only what is needed.

#### What to build
Create `tests/frontend/helpers.tsx`:
1. `renderWithRouter(ui, { route = '/', path = '*' })`. It wraps `ui` in a `MemoryRouter` starting at `route`, with a `<Routes>` and one `<Route path={path} element={ui} />` so that `useParams` works (for example `route: '/exam/abc'`, `path: '/exam/:token'`). It also renders a small `LocationDisplay` that shows the current pathname in an element with `data-testid="location"`, so tests can check navigation. It returns the Testing Library result plus a `user` from `userEvent.setup()`.
2. A `fakeTimers` option on `renderWithRouter` (or a separate `setupFakeTimers()` helper, your choice) that turns on `vi.useFakeTimers()` and creates `userEvent` with `advanceTimers: vi.advanceTimersByTime`. Without this, `userEvent` hangs under fake timers. Document how to turn the timers off again in `afterEach`.
3. `mockedApi`: `vi.mocked(api)` exported with a comment explaining the per-file `vi.mock` rule.
4. `stubDialog()`: makes `showModal` and `close` on `HTMLDialogElement.prototype` set and remove the `open` attribute, only if jsdom does not already do so, and returns the spies so tests can assert on them.
5. `stubLocation()`: replaces `window.location` with a plain object that has a writable `href`, restores it afterwards, and returns it so a test can read `href`.

Create `tests/frontend/fixtures.ts` with builder functions that take an optional partial and return a full, valid object: `makeStudent`, `makeSession` (a `SessionListItem`), `makeDashboardRow`, `makeExamListItem`, `makeExamPublic`, `makeExamSubmissionRow`, `makeActiveAttendance` and `makeInactiveAttendance`. Read `shared/src/types/` for the exact fields. All data must be obviously fake (for example `Test Student 1`, roll `1001`, `student1@example.com`).

Create `tests/frontend/helpers.test.tsx` with a few small checks: `renderWithRouter` makes `useParams` return the value from the route, `LocationDisplay` shows the current path, each fixture builder returns the overridden field and keeps the others, and `stubLocation` restores `window.location`.

#### Edge cases and things to watch
- Keep the helpers small and boring. No generic factories or classes. If a helper is only needed by one page, that page's issue should keep it local.
- The fixtures must type-check against `portal-shared`, so that a future change to a shared type breaks the fixture and not 20 tests silently.
- `userEvent.setup()` must be called once per test, not once per file.
- Do not export anything that mocks `fetch`. FT-04 does that in its own file.

#### How to test
- `npm test` passes, including `helpers.test.tsx`.
- `npm run typecheck` passes.
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] `renderWithRouter`, `mockedApi`, `stubDialog`, `stubLocation` and `LocationDisplay` exist and are tested.
- [ ] Every fixture builder returns a fully typed object and accepts overrides.
- [ ] Each helper has a one-line comment saying when to use it.
- [ ] The PR description lists what jsdom did and did not provide for dialogs and `location`.

#### Out of scope
- Tests for pages and components: FT-04 to FT-23.
- The written guide: FT-03.

### FT-03: Frontend testing guide

- Parent: Frontend component tests
- Labels: `test`, `easy`
- Size: S (1 point)
- Blocked by: FT-02

#### Summary
Write a one-page guide, `docs/frontend-testing.md`, that tells a student how to write a frontend test in this repo. Twenty people will write tests at the same time, and a shared guide keeps them consistent and reduces review comments.

#### Background
After FT-01 and FT-02 the tools and helpers exist. What is missing is the explanation of how to use them. Read `tests/frontend/helpers.tsx`, `tests/frontend/fixtures.ts` and `tests/frontend/setup.test.tsx` before you write anything. Write for a second-year student who has used React but never tested it.

#### What to build
Create `docs/frontend-testing.md` with these sections, in plain short paragraphs and bullets:
1. How to run: `npm run test:frontend`, one file (`npx vitest run --project frontend tests/frontend/pages/LoginPage.test.tsx`), and watch mode.
2. Where files go (the layout listed in this epic's introduction).
3. The shape of a test file, with one complete small example taken from a real test in the repo (copy it exactly and check that it runs).
4. Mocking the API: the per-file `vi.mock` line, `mockedApi`, `mockResolvedValue` and `mockRejectedValue`, and resetting mocks between tests.
5. Finding elements: the query order from the rules above, why not to use class names, and what `getBy`, `queryBy` and `findBy` mean (throws, returns null, waits).
6. Typing and clicking with `userEvent`, and the tip that `{` and `[` are special characters in `user.type` (type `{{` for a literal brace, or use `user.paste`).
7. Timers: when to use fake timers, how to advance them, and how to turn them off.
8. Dialogs and `window.location`: `stubDialog` and `stubLocation`.
9. Time zones: dates are shown in local time, so build expected values with the same `Date` calls and run your test with `TZ=UTC` and `TZ=Asia/Dhaka` to be sure.
10. A short list of common mistakes (forgetting `await` on `userEvent`, asserting before an async update, testing implementation details).

Open question for instructor: should "new frontend behaviour has a component test in `tests/frontend/`" be added to the definition of done in docs/github-issues.md? It would apply to every later issue, so leave it out of this PR until you get an answer in the issue comments.

#### Edge cases and things to watch
- Every command in the guide must work as written. Run each one.
- Do not paste whole test files. Short excerpts only, with the file path named.
- Do not copy text from Testing Library documentation. Link to it instead.

#### How to test
- Follow your own guide from a clean checkout and write one throwaway test. Do not commit it.
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] `docs/frontend-testing.md` has all ten sections.
- [ ] Every command and code excerpt in it was run.
- [ ] The guide is linked from the introduction of this epic in `docs/github-issues.md`.

#### Out of scope
- Changing the definition of done (waiting for the instructor's answer).
- Guides for backend or end-to-end tests.

### FT-04: API client tests

- Parent: Frontend component tests
- Labels: `test`, `medium`
- Size: M (2 points)
- Blocked by: FT-02

#### Summary
Test `frontend/src/api.ts`, the one module every page depends on. A wrong path, method or body here breaks a page without any page test noticing, because page tests replace this module with a mock.

#### Background
`request()` in `api.ts` wraps `fetch`. It always sends `credentials: 'include'` and a JSON content type, defaults to `GET`, sends the body as JSON text when there is one, and expects every response to look like `{ success, data, error }`. It returns `data` on success and throws an `Error` with the server's message otherwise. If the response is not JSON, it throws `Request failed (<status>)`. `sectionQuery` adds `?section=<value>` when a section is given.

Replace `fetch` for the whole file with `vi.stubGlobal('fetch', vi.fn())` and restore it with `vi.unstubAllGlobals()` in `afterEach`. Do not mock `api.ts` itself in this file, because it is the code under test.

#### What to build
In `tests/frontend/api.test.ts`:
1. `request` behaviour, tested through any one API function: success returns `data`; `success: false` throws the server `error` text; a non-JSON body with status 502 throws `Request failed (502)`; `success: false` with no `error` text throws `Request failed (<status>)`.
2. Request shape: `credentials` is `include`, the `Content-Type` header is `application/json`, a call with no body sends `body: undefined` and method `GET`, a call with a body sends the exact JSON text.
3. A table-driven test (`it.each`) that calls every function on `api` and checks the URL, method and body that `fetch` received. Cover all of them: `login`, `logout`, `me`, `attendanceStatus`, `markAttendance`, `getExamPublic`, `startExam`, `submitExam`, `getStudents`, `addStudent`, `updateStudent`, `deleteStudent`, `bulkAddStudents`, `startSession`, `closeSession`, `getSessions`, `getSession`, `createExam`, `getExams`, `getExamSubmissions`, `getDashboard`.
4. Section query: `getStudents('A1')` calls `/api/students?section=A1`, `getStudents()` calls `/api/students`, and the same for `getDashboard`.
5. A guard test: the table in step 3 must list every key of `api`. For example compare `Object.keys(api).sort()` with the names in your table, so a new function added later fails this test until someone adds a row.

#### Edge cases and things to watch
- The mock `Response` only needs `json()` and `status`. Do not build a real `Response` unless it is simpler for you.
- `startSession` sends `expires_at` and `name` as `undefined` when they are not given. `JSON.stringify` drops them. Assert the parsed body, not the raw string, so key order does not matter.
- A rejected `fetch` (network down) is not handled by `request()`. Do not add a test that expects a friendly message. If you want to document it, assert that the original error is thrown.

#### How to test
- `npm run test:frontend`
- Break one path in `api.ts` locally, check a test fails, then revert.
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Every function on `api` has a row in the table test.
- [ ] Success, server error and non-JSON error are all covered.
- [ ] The guard test fails when a new function is added to `api` without a row.

#### Out of scope
- Changing `api.ts` or the response format.
- Page behaviour.

### FT-05: Select component tests

- Parent: Frontend component tests
- Labels: `test`, `medium`
- Size: M (2 points)
- Blocked by: FT-02

#### Summary
Test the custom dropdown in `frontend/src/components/Select.tsx`. Almost every page uses it instead of a native `<select>`, and it has its own mouse and keyboard handling that no one tests today except through slow end-to-end tests.

#### Background
`Select` takes `value`, `onChange`, `options` and an accessible `label`. The trigger is a button with `aria-haspopup="listbox"` and `aria-expanded`. When open it shows a `ul` with `role="listbox"` and `li` items with `role="option"` and `aria-selected`. It supports ArrowUp and ArrowDown (which wrap around), Enter to pick, Escape and Tab to close, a click outside to close, and mouse hover to move the highlight. Escape calls `preventDefault` while open so that a surrounding `<dialog>` is not closed by the same key press.

The component is controlled: the label only changes when the parent passes a new `value`. Use a small wrapper component with `useState` in your test file for the tests that need the value to change.

#### What to build
In `tests/frontend/components/Select.test.tsx`:
1. Closed state: the trigger shows the label of the selected option, `aria-expanded` is `false`, there is no listbox.
2. Click opens the list, `aria-expanded` is `true`, every option is shown and only the selected one has `aria-selected="true"`.
3. Clicking an option calls `onChange` once with that option's value and closes the list.
4. Clicking the trigger again closes the list without calling `onChange`.
5. Keyboard: ArrowDown on the closed trigger opens it with the selected option highlighted; ArrowDown and ArrowUp move the highlight (check the `active` class) and wrap from last to first and first to last; Enter picks the highlighted option; Escape closes without calling `onChange`; Tab closes.
6. Escape while open prevents the default action. Use `fireEvent.keyDown` and check its return value is `false`, or check that a keydown handler on a parent sees `defaultPrevented`. Escape while closed must not be prevented.
7. A `mousedown` outside the component closes it. A `mousedown` inside it does not.
8. Hovering an option moves the highlight to it.
9. Controlled behaviour: in a wrapper with state, picking an option changes the trigger label.
10. The `mousedown` listener is removed on close and on unmount. Spy on `document.removeEventListener`, or check that a `mousedown` after unmount does not throw or call anything.

#### Edge cases and things to watch
- Do not rely on class names for anything except the highlight, which has no role. Everything else can be found by role.
- When `value` matches no option, the component renders an empty trigger. You do not need a test for that, but the component must not crash if you try it.
- Use at least three options so wrap-around is meaningful.

#### How to test
- `npm run test:frontend`
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Mouse, keyboard, outside click and controlled behaviour are each covered.
- [ ] The Escape `preventDefault` behaviour is checked in both the open and closed state.
- [ ] No test uses a fixed wait.

#### Out of scope
- Changing the component, for example the popup flip noted in its comment.
- The smoke test in FT-01. Keep that file as it is.

### FT-06: TimePicker component tests

- Parent: Frontend component tests
- Labels: `test`, `medium`
- Size: M (2 points)
- Blocked by: FT-02

#### Summary
Test `frontend/src/components/TimePicker.tsx`. It converts between a 12-hour display and a 24-hour value, and the conversion at 12 AM and 12 PM is easy to get wrong. The instructor uses it to set the expiry of an attendance session, so a wrong value closes a session at the wrong time.

#### Background
`value` is `HH:MM` in 24-hour time, or an empty string for "none". The trigger shows `hour:minute AM/PM`, or the placeholder (default `No expiry`) when empty. Opening it shows a dialog with three columns of buttons: hours `01` to `12`, minutes `00` to `55` in steps of 5, and `AM` and `PM`. The button that matches the current value has `aria-pressed="true"`. Clear sets the value to an empty string and closes. Done only closes. Escape closes (and calls `preventDefault`). Moving focus outside closes.

When a part has not been chosen yet, it defaults to the current time (`new Date()`), so those tests need a fixed system time: `vi.useFakeTimers()` and `vi.setSystemTime(new Date(2026, 0, 1, 15, 0))`. Build dates with the numeric constructor so the test does not depend on the time zone.

The component is controlled, so use a wrapper with `useState` for tests that pick more than one part.

#### What to build
In `tests/frontend/components/TimePicker.test.tsx`:
1. Display: empty value shows the placeholder, and a custom `placeholder` prop is respected. `14:05` shows `02:05 PM`, `00:00` shows `12:00 AM`, `12:30` shows `12:30 PM`, `09:00` shows `09:00 AM`.
2. Opening shows a dialog named by the `label` prop with 12 hour buttons, 12 minute buttons and two period buttons. The current hour, minute and period have `aria-pressed="true"`.
3. Picking an hour keeps the minute and the period: from `14:05`, picking `03` calls `onChange('15:05')`. From `09:05`, picking `12` gives `00:05`. From `14:05`, picking `12` gives `12:05`.
4. Picking a minute keeps the hour: from `14:05`, picking `30` gives `14:30`.
5. Picking a period keeps the hour on the clock: from `09:15`, PM gives `21:15`; from `21:15`, AM gives `09:15`; from `00:10`, PM gives `12:10`; from `12:10`, AM gives `00:10`.
6. Defaults from an empty value with the system time at 15:00: picking hour `04` gives `16:00`, picking minute `25` gives `15:25`, picking `AM` gives `03:00`, picking `PM` gives `15:00`.
7. Clear calls `onChange('')` and closes. Done closes without calling `onChange`.
8. Escape closes and is prevented when open, and is not prevented when closed.
9. Tab or a click that moves focus outside closes the picker. Moving focus between buttons inside the picker keeps it open.
10. A multi-step test with a stateful wrapper: pick hour, minute and period in turn and check the trigger text after each step.

#### Edge cases and things to watch
- Minutes only go in steps of 5. A value such as `14:07` shows `07` in the trigger but has no pressed minute button. Add one test that documents this and does not crash.
- Hour `12` is the tricky case in both directions. Make sure items 3 and 5 include it.
- Turn the fake timers off in `afterEach` so other tests are not affected.

#### How to test
- `npm run test:frontend`
- Run the file with `TZ=UTC` and with `TZ=Asia/Dhaka`: `TZ=Asia/Dhaka npx vitest run --project frontend tests/frontend/components/TimePicker.test.tsx`.
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] All 12 AM and 12 PM conversions in items 1, 3 and 5 are covered.
- [ ] The default-to-now behaviour is covered with a fixed system time.
- [ ] Passes in two different time zones.

#### Out of scope
- Changing the component or its minute step.
- SessionsPage, which uses this component (FT-12).

### FT-07: SessionStats component tests

- Parent: Frontend component tests
- Labels: `test`, `easy`
- Size: S (1 point)
- Blocked by: FT-02

#### Summary
Test `frontend/src/components/SessionStats.tsx` and the two helper functions it exports, `parseUtc` and `fmtDuration`. The instructor and the students look at this timer during class, and `fmtDuration` is also used by the exam page.

#### Background
Database timestamps are UTC text in the form `YYYY-MM-DD HH:MM:SS`. `parseUtc` turns one into a `Date`. `fmtDuration(ms)` formats milliseconds as `MM:SS`, or `H:MM:SS` once there is at least one hour, and never goes below zero. `SessionStats` shows a countdown to `expiresAt` (label `Time left`), or a count-up from `startedAt` when there is no expiry (label `Elapsed`), plus the present count and the absent count (`total - present`). It updates once a second with `setInterval`. Use fake timers and `vi.setSystemTime` to control the clock.

#### What to build
In `tests/frontend/components/SessionStats.test.tsx`:
1. `parseUtc('2026-12-05 09:30:00').toISOString()` is `2026-12-05T09:30:00.000Z`, whatever the machine time zone is.
2. `fmtDuration` with `0`, `999`, `59000`, `61000`, `3599000`, `3600000`, `3661000` and a negative number. Expected: `00:00`, `00:00`, `00:59`, `01:01`, `59:59`, `1:00:00`, `1:01:01`, `00:00`.
3. With an expiry 90 seconds in the future: shows `Time left` and `01:30`; after advancing 1 second it shows `01:29`.
4. With no expiry and a start 65 seconds in the past: shows `Elapsed` and `01:05`, and counts up by one each second.
5. After the expiry has passed, the countdown shows `00:00` and not a negative number.
6. `Present` shows the `present` prop and `Absent` shows `total - present`.
7. On unmount the interval is cleared: `vi.getTimerCount()` is `0`.

#### Edge cases and things to watch
- Set the system time before you render. The component reads `Date.now()` when it first renders.
- Advance timers inside `act`, or use `await vi.advanceTimersByTimeAsync(1000)`, so React applies the update before you assert.
- Turn fake timers off in `afterEach`.

#### How to test
- `npm run test:frontend`
- Run once with `TZ=Asia/Dhaka` as well.
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] `parseUtc` and `fmtDuration` are tested with the values above.
- [ ] Countdown, count-up, clamping at zero and cleanup are covered.

#### Out of scope
- Changing the component.
- Tests for the pages that use it.

### FT-08: Nav component tests

- Parent: Frontend component tests
- Labels: `test`, `easy`
- Size: S (1 point)
- Blocked by: FT-02

#### Summary
Test `frontend/src/components/Nav.tsx`: the links, the active link, the theme toggle and the logout button. Logout is the only way out of an instructor session, so it should not be tested only by hand.

#### Background
`Nav` shows the brand, four `NavLink`s (`/dashboard`, `/sessions`, `/students`, `/exams`), a theme button and a Logout button. `NavLink` adds the class `active` to the link that matches the current route. The theme button reads `document.documentElement.dataset.theme`, writes the new value to it and to `localStorage.theme`. Its label is `Dark mode` when the theme is `light` and `Light mode` otherwise. `frontend/index.html` sets the first value (`localStorage.theme` or `dark`) before React starts, so in a test you set it yourself. Logout calls `api.logout()` and then sets `window.location.href = '/login'`. jsdom prints a "not implemented: navigation" error for that, so use `stubLocation()` from FT-02.

#### What to build
In `tests/frontend/components/Nav.test.tsx`:
1. Renders the brand and the four links with the right `href` values.
2. At route `/students` the Students link has the `active` class and the others do not. Repeat for one more route.
3. With the theme set to `dark`, the button says `Light mode`. Clicking it sets `dataset.theme` and `localStorage.theme` to `light` and the button now says `Dark mode`. Clicking again goes back to `dark`.
4. With the theme set to `light`, the button says `Dark mode` and a click sets `dark`.
5. Logout calls `api.logout` once, and after it resolves `window.location.href` is `/login`. It is not set before the promise resolves.
6. Reset `dataset.theme` and `localStorage` after every test.

#### Edge cases and things to watch
- `NavLink` needs a router, so use `renderWithRouter`.
- A failing logout request is not handled in the component (there is no `catch`). Do not add a test for it. Mention it in the PR description if you want the instructor to look at it.

#### How to test
- `npm run test:frontend`
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Links, active state, both theme directions and logout are covered.
- [ ] Theme state does not leak between tests.

#### Out of scope
- Changing the navigation or theme behaviour.
- Dark mode styling (CSS).

### FT-09: LoginPage tests

- Parent: Frontend component tests
- Labels: `test`, `easy`
- Size: S (1 point)
- Blocked by: FT-02

#### Summary
Test `frontend/src/pages/LoginPage.tsx`, the instructor sign-in form. It is the entry to every other instructor page.

#### Background
The page shows a heading, a username input, a password input and a Log in button. On submit it calls `api.login(username, password)`. On success it calls the `onLogin` prop and navigates to `/dashboard`. On failure it shows the error message from the rejected promise in a paragraph with the class `error`. The error is cleared at the start of the next submit.

#### What to build
In `tests/frontend/pages/LoginPage.test.tsx`:
1. Renders the heading (match with a regular expression such as `/Instructor Login/`), both inputs and the button. The password input has `type="password"`.
2. Typing a username and password and clicking Log in calls `api.login` once with exactly those values.
3. On success `onLogin` is called once and the location becomes `/dashboard` (use `LocationDisplay`).
4. On failure the error text is shown, `onLogin` is not called and the location is unchanged.
5. After a failed attempt, a second successful attempt removes the error.
6. Pressing Enter in the password field submits the form.

#### Edge cases and things to watch
- The page uses `useNavigate`, so it needs a router. Use `renderWithRouter` with the route `/login`.
- Use fake credentials only, for example `test-instructor` and `not-a-real-password`.
- Do not assert that empty fields are blocked. They are not blocked today.

#### How to test
- `npm run test:frontend`
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Success and failure paths are covered, including navigation.
- [ ] The error clears on the next attempt.

#### Out of scope
- Changing the form, validation or roles (AUTH-01).
- The app-level redirect to `/login` (FT-23).

### FT-10: DashboardPage tests

- Parent: Frontend component tests
- Labels: `test`, `easy`
- Size: S (1 point)
- Blocked by: FT-02

#### Summary
Test `frontend/src/pages/DashboardPage.tsx`: the table of students with attendance and exam scores, and the section filter.

#### Background
On load the page calls `api.getDashboard(undefined)`. It shows one row per student with roll, name, section, attendance and exam score. Attendance is `<pct>% (<present>/<total>)`, or an em dash when the student has no sessions yet (`sessions_total` is 0). The exam score is `<total_score> / <total_possible>`. The section filter is a `Select` named `Section filter` with `All sections` plus the six sections from `portal-shared`. Choosing a section calls `api.getDashboard(section)`. An error from the API shows in a paragraph with the class `error`, and is cleared when the next load starts.

#### What to build
In `tests/frontend/pages/DashboardPage.test.tsx`:
1. First render calls `getDashboard` once with no section and shows the five column headers.
2. Rows show the values above: for example a student with 3 of 4 sessions shows `75% (3/4)`, a student with no sessions shows the dash, and the exam score shows `8 / 10`.
3. The filter lists `All sections` and all six sections.
4. Choosing `A2` calls `getDashboard('A2')` and shows the rows that the mock returns for it. Choosing `All sections` again calls it with `undefined`.
5. A rejected request shows the error message. A later successful load (after changing the section) removes it.
6. With an empty list there are no body rows.

#### Edge cases and things to watch
- Use `mockResolvedValueOnce` per call so the first and second load can return different rows.
- Find the section filter by its label with `getByRole('button', { name: 'Section filter' })`.
- Do not test the empty state text. The page has none today.

#### How to test
- `npm run test:frontend`
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Row formatting (percentage, dash, score) is covered.
- [ ] The filter calls the API with the right argument each time.
- [ ] Error show and clear are covered.

#### Out of scope
- Changing the table, the at-risk alerts (ATT-04) or semester filters (TERM-08).

### FT-11: AttendancePage tests

- Parent: Frontend component tests
- Labels: `test`, `medium`
- Size: M (2 points)
- Blocked by: FT-02

#### Summary
Test `frontend/src/pages/AttendancePage.tsx`, the page students use in class to mark themselves present. It polls the server, so most of the work is controlling time.

#### Background
The page calls `api.attendanceStatus()` on load and every 5 seconds. Until the first successful response it shows `Loading...` (a failed request is ignored, so it stays on `Loading...`). The status is either `{ active: false }`, which shows `No attendance session is running right now.`, or an active session, which shows the section, the marks, a `SessionStats` box, a roll number input and a Mark Present button. Submitting calls `api.markAttendance(roll)`. On success it shows `Attendance marked for roll <roll>. You earned <max_marks> marks.` and reloads the status. On failure it shows the error message in a paragraph with the class `error`. Both messages are cleared at the start of the next submit.

Use fake timers (`renderWithRouter` with the fake timers option from FT-02) and `makeActiveAttendance` and `makeInactiveAttendance` from the fixtures.

#### What to build
In `tests/frontend/pages/AttendancePage.test.tsx`:
1. Shows `Loading...` before the first response. If the first request rejects it keeps showing `Loading...` and does not crash.
2. With `{ active: false }` it shows the no-session message and no form.
3. With an active session it shows the section, the marks, the present and absent counts, the input and the button.
4. Marking success: typing a roll number and clicking Mark Present calls `markAttendance` once with that roll, shows the success message with the right roll and marks, and calls `attendanceStatus` again.
5. Marking failure: the error message is shown and the success message is not.
6. After a failure, a successful second attempt removes the error. After a success, a failed attempt removes the success message.
7. Polling: after 5 seconds `attendanceStatus` has been called a second time, and a changed `present_count` shows on screen.
8. After unmount, advancing 5 more seconds does not call `attendanceStatus` again.

#### Edge cases and things to watch
- Use `await vi.advanceTimersByTimeAsync(5000)` so the promise callbacks run.
- The page shows the marks from the current status, so check the number, not just the sentence.
- Do not test the exam or roll validation. The server does that.

#### How to test
- `npm run test:frontend`
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] All three views (loading, no session, active) are covered.
- [ ] Mark success, failure and message clearing are covered.
- [ ] Polling and cleanup on unmount are covered with fake timers.

#### Out of scope
- Changing the page, sign-in (AUTH-12) or attendance codes.
- `SessionStats` internals (FT-07).

### FT-12: SessionsPage start and close tests

- Parent: Frontend component tests
- Labels: `test`, `medium`
- Size: M (2 points)
- Blocked by: FT-02

#### Summary
Test how the instructor starts and closes an attendance session on `frontend/src/pages/SessionsPage.tsx`. A mistake in the start form, especially the expiry time, affects a whole class.

#### Background
When there is no active session the page shows a start form: a Section `Select` (default `A1`, the first section), an optional Name input, a Max marks input (default `10`), an `Expires at` `TimePicker` (shows `No expiry`) and a Start button. Submitting calls `api.startSession(section, Number(maxMarks), expires, name)`. The expiry is turned into an instant like this: the picker value is `HH:MM`, the code sets today's date in the browser time zone to that time and calls `toISOString()`. With no expiry, `undefined` is sent. After a successful start the list is loaded again. An error is shown in a paragraph with the class `error`.

When a session in the list has `status: 'active'` the form is hidden. The page then shows `Active session: <name> · <section> (<marks> marks)`, followed by the text `expires <time>` when there is an expiry, a `SessionStats` box and a Close Session button. Close calls `api.closeSession(id)` and loads the list again. The page also reloads every 5 seconds (that is tested in FT-13, not here).

Use the fixtures `makeSession` and `renderWithRouter`. Use fake timers with `vi.setSystemTime(new Date(2026, 11, 5, 10, 0))` so the expiry is predictable.

#### What to build
In `tests/frontend/pages/SessionsPage.start.test.tsx`:
1. With no active session the form is shown with the defaults above, and `getSessions` was called once.
2. Start with the defaults calls `startSession('A1', 10, undefined, '')`. Assert exactly what the code sends, including the empty name.
3. Changing the section (through the Select), the name and the max marks sends those values, and max marks is a number.
4. Setting an expiry through the picker (for example `05`, `05`, `PM`) sends `new Date(2026, 11, 5, 17, 5).toISOString()`. Build the expected value with the numeric `Date` constructor so the test works in any time zone.
5. After a successful start `getSessions` is called a second time.
6. A rejected start shows the error message and does not call `getSessions` again.
7. With an active session in the list the form is not shown, and the active summary, the Close Session button and the stats box are shown. The summary includes the name only when the session has one, and the expiry only when it has one.
8. Close Session calls `closeSession` with the session id and then `getSessions` again.

#### Edge cases and things to watch
- The expiry is today's date at the chosen time, even if that time has already passed. Do not add a test that expects a rejection. The server decides that.
- Run the file with `TZ=UTC` and `TZ=Asia/Dhaka`.
- You are testing the page, not the `Select` or `TimePicker`. Use them as a user would and do not test their internals again.
- The history list is covered in FT-13. Leave its filters alone.

#### How to test
- `npm run test:frontend`
- `TZ=Asia/Dhaka npx vitest run --project frontend tests/frontend/pages/SessionsPage.start.test.tsx`
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Defaults, changed values and the expiry conversion are covered.
- [ ] Form hidden when a session is active, and close works.
- [ ] Passes in two different time zones.

#### Out of scope
- Changing the form or the page layout.
- History and filters (FT-13).

### FT-13: SessionsPage history tests

- Parent: Frontend component tests
- Labels: `test`, `easy`
- Size: S (1 point)
- Blocked by: FT-02

#### Summary
Test the History list on `frontend/src/pages/SessionsPage.tsx`: how each row looks, the two filters, the export link and the 5 second refresh.

#### Background
Each session in the list shows a title (`<name> · <section>`, or only the section when there is no name), a line with the start time, the optional expiry, the marks and `<present>/<total> present`, a status chip, and an Export link to `/api/sessions/<id>/export`. The chip for an active session also has the class `chip-green`. Two filters sit above the list: a `Select` named `Filter by section` and a search box named `Filter by title`. The title filter ignores case and surrounding spaces, and a session without a name never matches a non-empty filter. The page reloads the list every 5 seconds.

Times are shown in local time, so build expected text with the same `Date` calls and run the test in two time zones. Use fake timers for the refresh test.

#### What to build
In `tests/frontend/pages/SessionsPage.history.test.tsx`:
1. Rows: a named session and an unnamed session show the right titles, the marks and the present count, and the right status text.
2. The active session's chip has the `chip-green` class and the closed one does not.
3. The Export link has `href="/api/sessions/<id>/export"` and the `download` attribute.
4. Filtering by section hides the other sections and `All sections` shows everything again.
5. Filtering by title is case-insensitive, trims spaces, and hides unnamed sessions. Clearing the box shows everything.
6. Both filters together only show sessions that match both.
7. The list refreshes every 5 seconds: a session added in the second response appears after advancing the timers.
8. A rejected `getSessions` shows the error message.

#### Edge cases and things to watch
- Fixtures: give the sessions fixed `started_at` and `expires_at` text such as `2026-12-05 09:00:00` and compute the expected local time in the test.
- The page also has a start form (FT-12). Do not assert on it here.
- With no sessions the list is empty and there is no empty-state text. Do not test text that does not exist.

#### How to test
- `npm run test:frontend`
- Run once with `TZ=Asia/Dhaka`.
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Row text, chip, export link, both filters and refresh are covered.
- [ ] Passes in two different time zones.

#### Out of scope
- Changing the list or the filters.
- Start and close (FT-12).

### FT-14: StudentsPage roster tests

- Parent: Frontend component tests
- Labels: `test`, `easy`
- Size: S (1 point)
- Blocked by: FT-02

#### Summary
Test the roster part of `frontend/src/pages/StudentsPage.tsx`: loading by section, switching section, and searching by roll number.

#### Background
The page loads students for one section at a time. The default is the first section, `A1`. It calls `api.getStudents(section)` and again each time the section changes. The roster card is headed `Roster (<section>)` and shows roll, email (or an em dash when there is none) and name for each student, with Edit and Delete buttons. A search box filters by `includes` on the roll number after trimming spaces. When nothing is shown the text `No students found.` appears. An API error shows in a paragraph with the class `error`.

The page also contains three closed `<dialog>` elements for adding, deleting and bulk import. Depending on the jsdom version, text inside a closed dialog may or may not be found by queries. Scope your roster queries with `within(...)` on the roster table to stay safe. Use `stubDialog()` from FT-02 if jsdom lacks `showModal`.

#### What to build
In `tests/frontend/pages/StudentsPage.roster.test.tsx`:
1. First load calls `getStudents('A1')` and shows `Roster (A1)` with a row per student.
2. A student with no email shows the dash.
3. Choosing another section in the `Section` select calls `getStudents` with it, the heading changes and the rows are replaced.
4. Typing in the search box filters by roll number. A partial match works, spaces around the query are ignored, and clearing the box shows everyone again.
5. A search with no match shows `No students found.`. An empty section shows the same text.
6. A rejected `getStudents` shows the error message.

#### Edge cases and things to watch
- Roll numbers are text. Search `10` should match `1001` and `2010`. Add both to your fixture.
- The search does not look at names. Check that typing a name matches nothing.
- The page has a `Section` select and, inside the add dialog, a `Student section` select. Query by the exact accessible name so you never pick the wrong one.

#### How to test
- `npm run test:frontend`
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Load, section switch, search and empty and error states are covered.

#### Out of scope
- Add, edit, delete and bulk import (FT-15, FT-16).
- Changing the page or adding pagination.

### FT-15: StudentsPage add and edit tests

- Parent: Frontend component tests
- Labels: `test`, `medium`
- Size: M (2 points)
- Blocked by: FT-02

#### Summary
Test the add and edit dialog on `frontend/src/pages/StudentsPage.tsx`. The same form serves both, and it is easy to break the reset between them.

#### Background
Add student opens the dialog (`showModal`) with empty fields and the Student section select set to the section currently shown on the page. Edit on a row opens the same dialog with that student's roll, name, email (empty text if none) and section filled in, and the title `Edit student`. Submit calls `api.addStudent({ roll_number, name, email, section })`, or `api.updateStudent(id, { roll_number, name, email, section })` when editing. On success the dialog closes (`close`) and the roster reloads. On failure the error is shown inside the dialog and it stays open. Cancel closes it. Clicking the dark area around the dialog (the dialog element itself, not its content) also closes it.

Use `stubDialog()` from FT-02 so you can check that `showModal` and `close` were called and that the `open` attribute is set and removed.

#### What to build
In `tests/frontend/pages/StudentsPage.form.test.tsx`:
1. Add student opens the dialog with title `Add student`, empty fields and the Student section equal to the page section (check one other section as well).
2. Filling the form and clicking Add calls `addStudent` with exactly those values, closes the dialog and calls `getStudents` again.
3. An empty email is sent as an empty string.
4. Edit opens the dialog with title `Edit student`, all four fields filled from the row and the button text `Save`. A student with a null email shows an empty email field.
5. Saving an edit calls `updateStudent` with the student id and the changed values.
6. After editing, opening Add student again shows empty fields and the title `Add student`.
7. A rejected save shows the error inside the dialog and keeps it open. Opening the dialog again clears the error.
8. Cancel closes the dialog and calls no API method. A click on the dialog backdrop closes it. A click inside the form does not.
9. Changing the Student section select in the form changes the section that is sent.

#### Edge cases and things to watch
- The page has two selects: `Section` (the roster filter) and `Student section` (inside the dialog). Query by the exact name.
- In the same dialog the Add and the Save text share the same button. Query by role and the exact name for the current mode.
- Use fake data such as `Test Student 1`, roll `1001`, `student1@example.com`.

#### How to test
- `npm run test:frontend`
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Add and edit are covered, including prefill and the reset between them.
- [ ] Success, failure, cancel and backdrop close are covered.

#### Out of scope
- Delete and bulk import (FT-16).
- Changing the form or adding validation.

### FT-16: StudentsPage delete and bulk import tests

- Parent: Frontend component tests
- Labels: `test`, `medium`
- Size: M (2 points)
- Blocked by: FT-02

#### Summary
Test the delete confirmation and the bulk import dialog on `frontend/src/pages/StudentsPage.tsx`. Delete removes data for good, and bulk import has hand-written parsing that is easy to break.

#### Background
Delete on a row opens a confirmation dialog with the text `Delete <roll> <name>? Their attendance and exam submissions are deleted too. This cannot be undone.` The Delete button in the dialog calls `api.deleteStudent(id)`, closes the dialog and reloads the roster. Cancel closes it with no call. A failure shows the error in the dialog.

Bulk import opens a dialog with a textarea. Each line is `roll, section, email, name`. The page trims every part, skips blank lines, turns the section to upper case, and joins everything after the third comma back into the name, so names with commas survive. Then it calls `api.bulkAddStudents(list)`. On success the textarea is cleared, the dialog closes and the roster reloads. On failure the error is shown and the text stays. The page does not check the section. The server rejects bad ones.

Use `stubDialog()` from FT-02. In `userEvent`, `{` and `[` are special in `user.type`. Use `user.paste(text)` for multi-line input, or `fireEvent.change` on the textarea.

#### What to build
In `tests/frontend/pages/StudentsPage.delete-bulk.test.tsx`:
1. Clicking Delete on a row opens the confirmation with the roll and name of that row in the text.
2. Confirming calls `deleteStudent` with the student id, closes the dialog and reloads the roster.
3. Cancel closes the dialog and calls no API method.
4. A rejected delete shows the error in the dialog and keeps it open.
5. Bulk import: the two lines `21,A1,jane@example.com,Test Student 1` and `22,b2,,Test Student 2` produce two entries with the section in upper case and an empty email for the second.
6. Blank lines and extra spaces around parts are ignored.
7. A name with a comma (`23,C1,,Student, Test`) keeps the whole name `Student, Test`.
8. A line with a missing section sends an empty section. The test documents that the page does not validate it.
9. Success clears the textarea, closes the dialog and calls `getStudents` again. Failure shows the error and keeps the text.
10. Cancel closes the bulk dialog without calling the API.

#### Edge cases and things to watch
- Check the object passed to `bulkAddStudents` with `toEqual`, including the key names.
- Opening the bulk dialog clears an earlier error. Opening delete does too. Add one check for each if it is cheap.
- The delete text uses the student's name. Use fake names.

#### How to test
- `npm run test:frontend`
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Delete confirm, cancel and failure are covered.
- [ ] Bulk parsing is covered for casing, blanks, commas in names and missing parts.
- [ ] Bulk success and failure are covered.

#### Out of scope
- Add and edit (FT-15).
- Changing the parser or adding validation.

### FT-17: ExamsPage tests

- Parent: Frontend component tests
- Labels: `test`, `medium`
- Size: M (2 points)
- Blocked by: FT-02

#### Summary
Test `frontend/src/pages/ExamsPage.tsx`: the exam list and the form that creates an exam from pasted JSON.

#### Background
The page loads `api.getExams()` and lists each exam with its title, `<n> submissions`, an optional date range, the share link as `/exam/<token>`, a View submissions link to `/exams/<id>/submissions` and an Export link to `/api/exams/<id>/export`. The date range only shows when both `starts_at` and `ends_at` are set, formatted by the exported `fmtDateTime`.

The create form has a title, an Opens at and a Closes at `datetime-local` input, a JSON textarea for the questions and an optional story textarea. Submitting parses the JSON, turns both dates into ISO text (empty stays empty) and calls `api.createExam(title, questions, startsAt, endsAt, story || null)`. On success all fields are cleared and the list reloads. On failure, including invalid JSON, the message is shown in a paragraph with the class `error`.

`user.type` treats `{` and `[` as special keys. Put the JSON into the textarea with `user.paste(json)` (after clicking the textarea) or with `fireEvent.change`. A `datetime-local` input accepts text like `2026-12-05T10:00` in `user.type`.

#### What to build
In `tests/frontend/pages/ExamsPage.test.tsx`:
1. Each exam shows the title, the submission count, the share link text and the two links with the right `href`. The Export link has the `download` attribute.
2. The date range shows when both dates exist and is hidden when either is missing. Compare it with `fmtDateTime(...)` imported from the page.
3. Filling the form and clicking Create Exam calls `createExam` with the title, the parsed question array, the two ISO dates (build expected values with `new Date('2026-12-05T10:00').toISOString()`) and `null` for an empty story.
4. A non-empty story is sent as text.
5. After success the fields are empty and `getExams` was called a second time.
6. Invalid JSON shows an error and does not call `createExam`. Do not assert the exact message, it depends on the Node version. Check that an error element appears.
7. A rejected `createExam` shows its message and keeps the field values.
8. Empty dates are sent as empty strings.
9. A rejected `getExams` shows the error message.

#### Edge cases and things to watch
- Run the file with `TZ=UTC` and `TZ=Asia/Dhaka`.
- The page does not check that the JSON is an array of questions. The server does. Do not add a test that expects the page to check it.
- Use short fake exams such as one question `What is 1 + 1?` with options `1` and `2`.

#### How to test
- `npm run test:frontend`
- `TZ=Asia/Dhaka npx vitest run --project frontend tests/frontend/pages/ExamsPage.test.tsx`
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] List rendering, links and date range are covered.
- [ ] Create success, invalid JSON and API failure are covered.
- [ ] Passes in two different time zones.

#### Out of scope
- Changing the form, an exam editor (EXAM-01) or other question types.
- Submissions page (FT-18).

### FT-18: ExamSubmissionsPage tests

- Parent: Frontend component tests
- Labels: `test`, `easy`
- Size: S (1 point)
- Blocked by: FT-02

#### Summary
Test `frontend/src/pages/ExamSubmissionsPage.tsx`, the list of scores for one exam.

#### Background
The route is `/exams/:id/submissions`. The page calls `api.getExamSubmissions(Number(id))` and lists each row as roll, name and `<score> marks`. A search box named `Search by roll number` filters by roll number only, ignoring case and surrounding spaces. When no rows are shown and there is no error, the text `No submissions found.` appears. A Back to exams link points at `/exams`. An API error is shown in a paragraph with the class `error`.

#### What to build
In `tests/frontend/pages/ExamSubmissionsPage.test.tsx`:
1. With route `/exams/5/submissions` the API is called with the number `5`, not the text `5`.
2. Each row shows the roll, the name and the marks.
3. Searching filters by roll number, ignoring case (use a roll such as `CSE-21`) and spaces. Clearing the box shows all rows.
4. Searching by a student's name shows nothing, because only rolls are searched.
5. An empty list and a search with no match both show `No submissions found.`.
6. On a rejected request the error is shown and the empty text is not.
7. The Back to exams link has `href="/exams"`.

#### Edge cases and things to watch
- Use `renderWithRouter` with `route: '/exams/5/submissions'` and `path: '/exams/:id/submissions'`.
- Scores can be 0. Add a row with 0 marks and check it shows `0 marks`.

#### How to test
- `npm run test:frontend`
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Route parameter, rows, search and empty and error states are covered.

#### Out of scope
- Changing the page, sorting or export.

### FT-19: ExamPage start screen tests

- Parent: Frontend component tests
- Labels: `test`, `easy`
- Size: S (1 point)
- Blocked by: FT-02

#### Summary
Test what a student sees on `frontend/src/pages/ExamPage.tsx` before the exam starts: loading, an unknown link, the opening times and the roll number form.

#### Background
The route is `/exam/:token`. The page calls `api.getExamPublic(token)`. Until it answers, the page shows `Loading...`. If it fails, only the error message is shown and there is no form. Otherwise the page shows the exam title, the text `Opens <time>, closes <time>.` when the exam has both times, and a roll number input with a Start button. Start with an empty roll number does nothing. Otherwise it calls `api.startExam(token, roll)` and then `api.getExamPublic(token)` a second time, because the questions are hidden until the exam opens. If either call fails, the message is shown under the form and the student stays on this screen.

All ExamPage issues (FT-19 to FT-22) will need a way to get to the exam screen. Keep a small local `renderExam()` in your own file. Do not edit the shared helpers in this PR.

#### What to build
In `tests/frontend/pages/ExamPage.start.test.tsx`:
1. Shows `Loading...` before the first response.
2. A rejected `getExamPublic` (for example `Exam not found`) shows only that message, with no roll input.
3. A loaded exam shows the title and the opening and closing times. Compare the text with `fmtDateTime` imported from `ExamsPage`.
4. An exam without times shows no `Opens` text.
5. Clicking Start with an empty roll number calls neither `startExam` nor `getExamPublic` again.
6. A roll number and Start call `startExam(token, roll)` with the token from the route, then `getExamPublic` a second time, and the question screen appears.
7. A rejected `startExam` shows its message and keeps the start screen.
8. A rejected second `getExamPublic` shows the error and keeps the start screen.

#### Edge cases and things to watch
- Use `renderWithRouter` with `route: '/exam/test-token'` and `path: '/exam/:token'`.
- The exam can be closed with no questions yet. Include one fixture with an empty `questions` array.
- Run in two time zones for item 3.

#### How to test
- `npm run test:frontend`
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Loading, error, times, empty roll and both start failures are covered.

#### Out of scope
- Answering and submitting (FT-20), the timer (FT-21) and the story (FT-22).
- Changing the page or checking roll numbers in the browser.

### FT-20: ExamPage answering and submitting tests

- Parent: Frontend component tests
- Labels: `test`, `medium`
- Size: M (2 points)
- Blocked by: FT-02

#### Summary
Test how a student picks answers and submits on `frontend/src/pages/ExamPage.tsx`. A bug here costs a student marks.

#### Background
After Start, the page shows each question as `<number>. <text> (<marks> marks)` with one radio button per option. Radios in one question share a name (`q0`, `q1`, ...). The Submit Exam button calls `api.submitExam(token, roll, answers)` where `answers` is an array with the chosen option index for each question and `null` for a question that was not answered. On success the page shows the title and `Your score: <score> / <max_score>`. On failure the message is shown and the student can submit again. While a submit is in flight a second click does nothing, which a `useRef` guards.

Keep a local `renderExam()` in your own file (see FT-19) that renders the page, types a roll number, clicks Start and waits for the questions. Use an exam with three questions of 2, 2 and 1 marks.

#### What to build
In `tests/frontend/pages/ExamPage.answers.test.tsx`:
1. All three questions are shown with their number, text and marks, and each option is a radio. None is checked at first.
2. Choosing an option checks it and unchecks the other options of the same question. Questions are independent.
3. Changing an answer replaces the old one.
4. Submitting after answering questions 1 and 3 calls `submitExam` once with the token, the roll and for example `[1, null, 0]`.
5. After success the questions are gone and `Your score: 4 / 5` is shown with the title.
6. A rejected submit shows the error and keeps the form with the chosen answers. A second click then succeeds and shows the score. The error is cleared at the start of the second attempt.
7. Two quick clicks while the first request is still pending call `submitExam` once. Use a promise you resolve yourself.

#### Edge cases and things to watch
- No fake timers are needed here. The page sets a one second interval that React Testing Library cleans up when the test ends.
- `answers` are indexes, not option text. Check the exact array with `toEqual`.
- Do not test the autosave and the timer in this file. They belong to FT-21.

#### How to test
- `npm run test:frontend`
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Rendering, choosing, changing and the submitted array (with `null`) are covered.
- [ ] Success, retry after failure and double click are covered.

#### Out of scope
- Timer and autosave (FT-21).
- Changing the page or the grading, which the server does.

### FT-21: ExamPage timer and autosave tests

- Parent: Frontend component tests
- Labels: `test`, `hard`
- Size: L (3 points)
- Blocked by: FT-02

#### Summary
Test the two hardest behaviours of `frontend/src/pages/ExamPage.tsx`: the countdown with its automatic submit, and the answers that are saved in the browser so a refresh does not lose them. Both depend on time and on `localStorage`, so this is the most difficult test file in the epic. Read the page code carefully before you start.

#### Background
When the exam starts, the server returns `remaining_seconds`, or `null` when the exam has no end time. The page sets a deadline of `now + remaining_seconds * 1000` using the browser clock at that moment, so a wrong student clock does not matter. A `role="timer"` element shows the time left (`Time left`), or the time elapsed (`Elapsed`) when there is no deadline. It updates every second. When the time reaches zero the label becomes `Time is up, submitting...`, the radios and the Submit Exam button become disabled, and the page submits once with the latest answers. If that automatic submit fails, the page does not retry on every tick.

While the exam is running, the answers are saved to `localStorage` under the key `exam-answers:<token>:<roll>` as a JSON array. When the same student starts again, the saved array is used if it is an array of the same length as the question list. A corrupt entry or an array of the wrong length is ignored. After a successful submit the key is removed and nothing is written again.

Use `renderWithRouter` with fake timers (FT-02) and `vi.setSystemTime`. Control time with `await vi.advanceTimersByTimeAsync(...)`. Keep a local `renderExam()` in your own file. Clear `localStorage` in `beforeEach`.

#### What to build
In `tests/frontend/pages/ExamPage.timer.test.tsx`:
1. With `remaining_seconds: 90` the timer shows `01:30` and `Time left`. After 1 second it shows `01:29`.
2. With `remaining_seconds: null` the timer shows `Elapsed` and counts up from `00:00`.
3. When the countdown reaches zero: the label changes to `Time is up, submitting...`, the radios and the Submit Exam button are disabled, and `submitExam` is called exactly once with the answers chosen so far, including an answer picked one second before time ran out.
4. After the automatic submit succeeds the score is shown and no further `submitExam` call happens when more time passes.
5. If the automatic submit fails, the error is shown and `submitExam` is still called only once after 5 more seconds.
6. Choosing answers writes the array to the key `exam-answers:<token>:<roll>`.
7. Unmount, render again, start with the same roll number, and the earlier answers are checked.
8. A different roll number starts with no answers checked.
9. A saved array with the wrong length and a saved text that is not valid JSON are both ignored and the exam starts with no answers.
10. After a successful submit the key is removed from `localStorage`.
11. After the result is shown, no timers are left: `vi.getTimerCount()` is `0`.

#### Edge cases and things to watch
- `useState(Date.now())` and `startedAt` read the clock when the exam starts, so set the system time before you click Start.
- `userEvent` needs `advanceTimers: vi.advanceTimersByTime` under fake timers, or it will hang. The helper from FT-02 does this.
- Keep assertions on text and state, not on exact internal numbers like `deadline`.
- Turn fake timers off and clear `localStorage` in `afterEach`.
- If a test is flaky, the cause is almost always a missing `await` on an async timer advance.

#### How to test
- `npm run test:frontend`
- Run the file five times in a row to check it is not flaky.
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Countdown, count-up, time-up behaviour and the one-time automatic submit are covered.
- [ ] Autosave write, restore, mismatch, corrupt entry and cleanup are covered.
- [ ] The file passes five times in a row.

#### Out of scope
- Changing the timer or autosave behaviour.
- Server-side time checks.
- Other ExamPage tests (FT-19, FT-20, FT-22).

### FT-22: ExamPage story tests

- Parent: Frontend component tests
- Labels: `test`, `easy`
- Size: S (1 point)
- Blocked by: FT-02

#### Summary
Test the story panel on `frontend/src/pages/ExamPage.tsx`, which shows markdown written by the instructor next to the questions. It is also a place where text from a user turns into HTML, so it needs a security test.

#### Background
When an exam has a `story`, the question screen shows it in an `aside` labelled `Story`, beside the form, rendered by `react-markdown`. The story is not shown on the start screen. When there is no story the form is shown alone, with no `aside`. The code comment says `react-markdown` does not render raw HTML, so a story cannot inject a script. That is a claim worth a test. Version note: this repo uses `react-markdown` 10. How it treats raw HTML tags (dropped or shown as text) can differ between versions, so test that no HTML element is created and do not test which of the two happens.

Keep a local `renderExam()` in your own file (see FT-19) that gets to the question screen.

#### What to build
In `tests/frontend/pages/ExamPage.story.test.tsx`:
1. With a story such as `# Case\n\nA **bold** claim.\n\n- one\n- two`, the `Story` region contains a heading `Case`, bold text and a list with two items.
2. Without a story there is no `Story` region.
3. The story is not visible on the start screen, before the roll number is entered.
4. A story containing `<script>window.__storyXss = true</script>` and `<b>raw</b>` creates no `script` and no `b` element inside the story, and `window.__storyXss` stays `undefined`.
5. A story with an image tag such as `<img src=x onerror="window.__storyXss = true">` creates no `img` element from the HTML. `window.__storyXss` stays `undefined`.
6. A markdown link `[click](javascript:window.__storyXss=true)` does not keep a `javascript:` value in any `href`.
7. A normal markdown link `[docs](https://example.com)` keeps its `href`.

#### Edge cases and things to watch
- Query the story with `screen.getByRole('complementary', { name: 'Story' })` (an `aside` has the role `complementary`). Use `within(...)` for the checks inside it.
- If item 6 fails, do not change the app. Report it to the instructor in the issue comments with the exact output. That would be a real XSS finding.
- Escape characters in the story strings carefully in your test file.

#### How to test
- `npm run test:frontend`
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Rendering, the no-story case and the start screen are covered.
- [ ] The script, `onerror` and `javascript:` cases are covered.

#### Out of scope
- Changing the page or adding a sanitiser.
- Markdown styling.

### FT-23: App routing and ProtectedRoute tests

- Parent: Frontend component tests
- Labels: `test`, `medium`
- Size: M (2 points)
- Blocked by: FT-02, AUTH-01

#### Summary
Test `frontend/src/App.tsx`: which pages need sign-in, where an anonymous visitor is sent, and what happens on an unknown path. This is the single place where instructor pages are protected in the browser. It is blocked by AUTH-01, because that issue changes the sign-in state from a true or false flag to a role. Write the test once against the new code.

#### Background
`App` calls `api.me()` on load and keeps the answer in state. The public routes are `/attendance`, `/exam/:token` and `/login`. The routes `/dashboard`, `/sessions`, `/students`, `/exams` and `/exams/:id/submissions` are wrapped in `ProtectedRoute`, which shows `Loading...` while the answer is pending, redirects to `/login` when the visitor is not the instructor, and otherwise shows the `Nav` and the page. Any other path redirects to `/dashboard`. `LoginPage` receives an `onLogin` callback that marks the visitor as signed in.

`App` creates its own `BrowserRouter`, so `MemoryRouter` from the helper will not work. Set the URL before rendering with `window.history.pushState({}, '', '/students')`, and check `window.location.pathname` afterwards.

To test routing and nothing else, replace every page and `Nav` with a small stub using `vi.mock` for each module, for example `vi.mock('../../../frontend/src/pages/StudentsPage', () => ({ default: () => <div>Students page</div> }))`. The stub for `LoginPage` should render a button that calls `onLogin` and then navigates to `/dashboard` with `useNavigate`.

#### What to build
In `tests/frontend/pages/App.test.tsx`:
1. A visitor who is not signed in (the mock `me` returns no role, or rejects) can open `/attendance`, `/exam/abc` and `/login` and stays on the same path.
2. The same visitor opening each of the five protected paths ends on `/login`, and the page stub is not shown.
3. While `me` has not answered, a protected path shows `Loading...`.
4. A signed-in instructor sees each of the five protected pages, and the `Nav` stub, at the right path.
5. An unknown path as the instructor ends on `/dashboard`.
6. An unknown path as an anonymous visitor ends on `/login`.
7. The `onLogin` callback gives access: start on `/login` as an anonymous visitor, click the stub's button, and the dashboard stub is shown.

#### Edge cases and things to watch
- Reset the URL (`window.history.pushState({}, '', '/')`) and the mocks in `beforeEach`.
- Read the current shape of the `me` response in `shared/src/types/auth.ts` and `AUTH-01` before writing the mock. After AUTH-01 it is a role, not `is_admin`.
- Later issues (AUTH-10, TERM-09 and others) will change `App.tsx`. Their owners will update this test. Keep it short and easy to read to make that easy.

#### How to test
- `npm run test:frontend`
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] Public routes, protected routes, loading, redirects and the login callback are covered.
- [ ] Pages are stubbed so the test fails only when routing breaks.

#### Out of scope
- Changing `App.tsx` or the route table.
- Student routes and route guards (AUTH-10).

### FT-24: Frontend coverage report

- Parent: Frontend component tests
- Labels: `test`, `easy`
- Size: S (1 point)
- Blocked by: FT-02

#### Summary
Add a command that shows how much of `frontend/src` the component tests run, so the class can see which pages are still untested. It reports numbers. It does not fail the build.

#### Background
Coverage tells you which lines ran during the tests. It does not tell you the tests are good. Vitest can produce it with the V8 engine. This is an extra dependency, so it is listed here and approved: `@vitest/coverage-v8`, in the same version as the installed `vitest` (4.1.12 when this was written; check `npx vitest --version`).

Open question for instructor: should a minimum, for example 80 percent of lines in `frontend/src`, fail `npm test` once the page issues are merged? Do not add a threshold until this is answered in the issue comments.

#### What to build
1. Install `@vitest/coverage-v8` as a root `devDependency`, matching the Vitest version, and commit `package-lock.json`.
2. Add `coverage` settings to the frontend project in `vitest.config.mts`: include `frontend/src/**/*.{ts,tsx}`, exclude `frontend/src/main.tsx`, reporters `text` and `html`, output folder `coverage`.
3. Add the script `"test:coverage": "vitest run --project frontend --coverage"` to the root `package.json`.
4. Add `coverage/` to `.gitignore`.
5. Run it and paste the table in the PR description. Say which files are at zero and which are above 80 percent at the time you run it.
6. Add a short paragraph to `docs/frontend-testing.md` (from FT-03) saying how to run it and how to read the table. If FT-03 is not merged yet, put the paragraph in the PR description and tell the author of FT-03.

#### Edge cases and things to watch
- Coverage must not change the normal `npm test` run or its speed. It runs only with the new script.
- The `coverage` folder must not be committed.
- Files with no tests must still appear in the table at zero. Setting `coverage.include` is what makes Vitest count them. Check this in the Vitest 4 documentation, because older versions used an `all` option for it.

#### How to test
- `npm run test:coverage` prints a table and creates `coverage/index.html`.
- `git status` shows no coverage files.
- `npm test` is unchanged.
- Follow the definition of done in docs/github-issues.md

#### Acceptance criteria
- [ ] `npm run test:coverage` prints a per-file table for `frontend/src`.
- [ ] `coverage/` is ignored by git.
- [ ] No threshold is set. `npm test` is unchanged.

#### Out of scope
- A coverage gate in CI (waiting for the instructor's answer).
- Coverage for the backend.

---

## Suggested order

Each wave can start once every issue in the earlier waves that it depends on is merged. Issues in the same wave can be worked on at the same time.

- Wave 1: AUTH-01, AUTH-02, AUTH-03, TERM-01, ATT-01, EXAM-01, EXAM-03, EXAM-06, EXAM-09, GH-02, FT-01
- Wave 2: AUTH-04, TERM-02, TERM-03, TERM-07, ATT-03, ATT-04, EXAM-02, EXAM-04, EXAM-05, CP-01, ASG-01, CONT-01, REP-03, FT-02
- Wave 3: AUTH-05, AUTH-06, AUTH-09, TERM-04, CP-02, ASG-02, CONT-02, CONT-03, CONT-06, FT-03, FT-04, FT-05, FT-06, FT-07, FT-08, FT-09, FT-10, FT-11, FT-12, FT-13, FT-14, FT-15, FT-16, FT-17, FT-18, FT-19, FT-20, FT-21, FT-22, FT-23, FT-24
- Wave 4: AUTH-07, AUTH-08, AUTH-10, AUTH-11, TERM-05, TERM-06, CP-03, CP-08, ASG-03, ASG-04
- Wave 5: AUTH-12, AUTH-13, AUTH-14, AUTH-15, TERM-08, TERM-10, TERM-12, ATT-02, CP-04, CP-05, ASG-05, ASG-06, CONT-04, CONT-05, CONT-07
- Wave 6: AUTH-17, TERM-09, TERM-11, ATT-05, EXAM-07, EXAM-10, CP-06, CP-07, CP-10, CP-11, ASG-07, CONT-08, REP-01, GH-01
- Wave 7: AUTH-16, TERM-13, TERM-14, EXAM-08, CP-09, ASG-08, ASG-09, REP-02, REP-04, GH-03
- Wave 8: TERM-15, ASG-10, GH-04
- Wave 9: TERM-16, ASG-11
- Wave 10: ASG-12, REP-05
- Wave 11: REP-06
- Wave 12: REP-07
