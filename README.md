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
   `better-sqlite3` is a native module: on common platforms (Linux x64/arm64,
   recent Node versions) `npm install` pulls a prebuilt binary and just
   works, but on an unsupported platform it needs a C++ build toolchain
   (`build-essential`/`python3`) to compile from source. `backend/data.sqlite`
   is created automatically on first run — don't manually copy it between
   environments.
2. `cd backend && npm install --production`
3. `cd frontend && npm install && npm run build` (outputs `frontend/dist`)
4. From the repo root: `pm2 start ecosystem.config.js`. This app must run as
   a single PM2 instance — see the comment in `ecosystem.config.js`.
5. Copy `nginx.conf.example` to your Nginx sites-available, update `server_name`
   and the `root` path, then reload Nginx.
6. Point DNS at the VPS and set up SSL (e.g. via `certbot --nginx`) **before**
   trying to log in. The admin login session cookie is `secure: true` in
   production, so it is only ever stored by the browser over HTTPS — over
   plain HTTP, login will appear to succeed but the session will never
   stick, and you'll be bounced straight back to `/login`. See the comment
   at the top of `nginx.conf.example` for details.
