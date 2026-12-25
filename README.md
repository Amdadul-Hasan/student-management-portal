# CSE 3100 Student Management Portal

Attendance tracking and auto-graded MCQ exams for lab sections, with a single
instructor login and no student accounts.

## Local development

This is an npm workspaces monorepo (`backend`, `frontend`, `shared`). Install
once from the repo root:
```
npm install
cp backend/.env.example backend/.env   # edit ADMIN_USERNAME/ADMIN_PASSWORD/SESSION_SECRET
npm run seed:demo -w portal-backend    # optional: adds 3 demo students to A1
npm run seed:curriculum                # optional: seeds Lab 1-7 for the active semester
```

Backend (TypeScript, run with tsx):
```
npm run dev:backend
```

Frontend (separate terminal):
```
npm run dev:frontend
```

Current pages and routes:

- Student: `/attendance`, `/my-attendance`, `/onboarding`, `/me/assignments`,
  `/me/assignments/:id`, and `/exam/:token`.
- Instructor: `/login`, `/dashboard`, `/sessions`, `/students`, `/semesters`,
  `/exams`, `/exams/:id/submissions`, `/exams/:id/analysis`, and `/assignments`.

The `:token` and `:id` parts are route parameters. Unrecognized paths redirect to
`/dashboard`.

## Environment variables

Copy `backend/.env.example` to `backend/.env` for local development. Keep real
credentials in the ignored `.env` file; use placeholders in shared examples.

| Variable | Purpose |
| --- | --- |
| `PORT` | Backend HTTP port; defaults to `4000`. |
| `ADMIN_USERNAME` | Username for instructor password login. |
| `ADMIN_PASSWORD` | Password for instructor password login. |
| `SESSION_SECRET` | Secret used to sign session cookies; production requires at least 16 characters. |
| `DB_PATH` | SQLite database path, relative to the backend directory; defaults to `backend/data.sqlite`. |
| `NODE_ENV` | Runtime mode. Set to `production` on the server; production enables secure cookies and requires Google OAuth settings. |
| `GOOGLE_CLIENT_ID` | Google OAuth web client ID. Required in production. |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret. Required in production. |
| `GOOGLE_REDIRECT_URI` | OAuth callback URL registered with Google. Required in production. |
| `ALLOWED_EMAIL_DOMAINS` | Comma-separated email domains allowed for Google sign-in. |
| `GITHUB_TOKEN` | Optional read-only GitHub token used for GitHub activity. |

## Running tests

From the repo root:
```
npm run typecheck   # tsc --noEmit for shared, backend and frontend
npm test            # vitest (backend API and shared unit tests)
npm run test:e2e    # playwright, headless (needs `npx playwright install chromium` once)
```

## Production deployment (VPS)

1. Copy the repo to the VPS, create `backend/.env` with real credentials.
   `better-sqlite3` is a native module: on common platforms (Linux x64/arm64,
   recent Node versions) `npm install` pulls a prebuilt binary and just
   works, but on an unsupported platform it needs a C++ build toolchain
   (`build-essential`/`python3`) to compile from source. `backend/data.sqlite`
   is created automatically on first run — don't manually copy it between
   environments.
2. From the repo root: `npm install` (the backend runs TypeScript via `tsx`, a
   dev dependency, so do not use `--production`).
3. `npm run build` (outputs `frontend/dist`, which the backend serves)
4. From the repo root: `pm2 start ecosystem.config.js`. One PM2 process serves
   both the API and the frontend. It must run as a single instance, see the
   comment in `ecosystem.config.js`.
5. Copy `nginx.conf` to your Nginx sites-available, update `server_name`,
   then reload Nginx.
6. Point DNS at the VPS and set up SSL (e.g. via `certbot --nginx`) **before**
   trying to log in. The admin login session cookie is `secure: true` in
   production, so it is only ever stored by the browser over HTTPS — over
   plain HTTP, login will appear to succeed but the session will never
   stick, and you'll be bounced straight back to `/login`.

Pushes to `master` deploy automatically via `.github/workflows/deploy.yml`. To release, open a pull request from `develop` into `master`.

On a pull request, `/grade` suggests a mark and then merges the pull request into `develop`. Questions in issue or pull request comments are answered by an AI teaching assistant; `/ask <question>` forces a reply.
Prerequisites:

1. Repository secrets `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY` and `APP_DIR`.
2. Repository secret `API_ENV`, holding the full backend env file. It is
   written to the server as-is on every deploy. To set or update it:
   ```
   gh secret set API_ENV < backend/.env.production
   ```
3. Node, npm, PM2 and rsync installed on the server. The workflow uploads the
   code to `APP_DIR` itself, so no clone is needed there.
