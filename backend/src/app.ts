import fs from 'fs';
import path from 'path';
import express, { type ErrorRequestHandler, type Express } from 'express';
import session from 'express-session';
import type { DataSource } from 'typeorm';
import { createReply } from 'portal-shared';
import { getGoogleConfig } from './env';
import { authenticate } from './middleware/auth';
import googleAuth from './routes/auth/google';
import googleCallback from './routes/auth/google-callback';
import login from './routes/auth/login';
import logout from './routes/auth/logout';
import me from './routes/auth/me';
import loginAsStudent from './routes/test/login-as-student';
import myAttendance from './routes/me/attendance';
import listSemesters from './routes/semesters/list';
import createSemester from './routes/semesters/create';
import activateSemester from './routes/semesters/activate';
import archiveSemester from './routes/semesters/archive';
import listStudents from './routes/students/list';
import bulkCreateStudents from './routes/students/bulk-create';
import createStudent from './routes/students/create';
import updateStudent from './routes/students/update';
import removeStudent from './routes/students/remove';
import enrollStudent from './routes/students/enroll';
import listAssignments from './routes/assignments/list';
import createAssignment from './routes/assignments/create';
import updateAssignment from './routes/assignments/update';
import removeAssignment from './routes/assignments/remove';
import createSession from './routes/sessions/create';
import closeSession from './routes/sessions/close';
import listSessions from './routes/sessions/list';
import getSession from './routes/sessions/get';
import exportAttendance from './routes/sessions/export';
import attendanceStatus from './routes/attendance/status';
import markAttendance from './routes/attendance/mark';
import createExam from './routes/exams/create';
import updateExam from './routes/exams/update';
import getExamDetail from './routes/exams/detail';
import listExams from './routes/exams/list';
import examSubmissions from './routes/exams/submissions';
import exportSubmissions from './routes/exams/export';
import examAnalysis from './routes/exams/analysis';
import getPublicExam from './routes/exams/get-public';
import startExam from './routes/exams/start';
import submitExam from './routes/exams/submit';
import getDashboard from './routes/dashboard/get';
import { SqliteSessionStore } from './util/session-store';
import submitAssignment from './routes/assignments/submit';
import meAssignments from './routes/assignments/me';
import listLabs from './routes/labs/list';
import updateLab from './routes/labs/update';
import listMaterials from './routes/materials/list';
import createMaterial from './routes/materials/create';
import reorderMaterials from './routes/materials/reorder';
import updateMaterial from './routes/materials/update';
import removeMaterial from './routes/materials/remove';

const FRONTEND_DIST = path.join(__dirname, '..', '..', 'frontend', 'dist');
const hasFrontendBuild = fs.existsSync(FRONTEND_DIST);
const MIN_SESSION_SECRET_LENGTH = 16;
const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function resolveSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  const isProduction = process.env.NODE_ENV === 'production';

  if (isProduction && (!secret || secret.length < MIN_SESSION_SECRET_LENGTH)) {
    throw new Error(`SESSION_SECRET must be set to a strong value (at least ${MIN_SESSION_SECRET_LENGTH} characters) in production`);
  }

  return secret || 'dev-secret-change-me';
}

function assertGoogleConfigInProduction(): void {
  if (process.env.NODE_ENV !== 'production') return;

  const { clientId, clientSecret, redirectUri } = getGoogleConfig();
  const missing = [
    !clientId?.trim() && 'GOOGLE_CLIENT_ID',
    !clientSecret?.trim() && 'GOOGLE_CLIENT_SECRET',
    !redirectUri?.trim() && 'GOOGLE_REDIRECT_URI',
  ].filter(Boolean);

  if (missing.length > 0) {
    throw new Error(`Missing required Google OAuth environment variable(s) in production: ${missing.join(', ')}`);
  }
}

const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    console.error('JSON parse failure:', { type: err.type });
    createReply(res, 400, { error: 'Invalid request' });
    return;
  }

  console.error(err.stack);
  const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 600
    ? err.status
    : Number.isInteger(err.statusCode) && err.statusCode >= 400 && err.statusCode < 600
      ? err.statusCode
      : 500;
  createReply(res, status, { error: status === 500 ? 'Internal server error' : 'Invalid request' });
};

declare global {
  namespace Express {
    interface Locals {
      db: DataSource;
    }
  }
}

export function createApp(db: DataSource): Express {
  const app = express();
  app.locals.db = db;
  app.set('trust proxy', 1);
  app.use(express.json());

  if (hasFrontendBuild) app.use(express.static(FRONTEND_DIST));

  app.use(session({
    secret: resolveSessionSecret(),
    resave: false,
    saveUninitialized: false,
    store: new SqliteSessionStore(db),
    cookie: {
      maxAge: SESSION_MAX_AGE_MS,
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    },
  }));

  assertGoogleConfigInProduction();
  app.use(authenticate);

  app.get('/api/health', (_req, res) => createReply(res, 200, { data: { ok: true } }));
  app.use('/api', login);
  app.use('/api', googleAuth);
  app.use('/api', googleCallback);
  app.use('/api', logout);
  app.use('/api', me);
  if (process.env.NODE_ENV === 'test') app.use('/api', loginAsStudent);

  app.use('/api', listSemesters);
  app.use('/api', createSemester);
  app.use('/api', activateSemester);
  app.use('/api', archiveSemester);
  app.use('/api', listStudents);
  app.use('/api', bulkCreateStudents);
  app.use('/api', createStudent);
  app.use('/api', updateStudent);
  app.use('/api', removeStudent);
  app.use('/api', enrollStudent);
  app.use('/api', listAssignments);
  app.use('/api', createAssignment);
  app.use('/api', updateAssignment);
  app.use('/api', removeAssignment);
  app.use('/api', createSession);
  app.use('/api', closeSession);
  app.use('/api', listSessions);
  app.use('/api', getSession);
  app.use('/api', exportAttendance);
  app.use('/api', attendanceStatus);
  app.use('/api', markAttendance);
  app.use('/api', myAttendance);
  app.use('/api', createExam);
  app.use('/api', updateExam);
  app.use('/api', getExamDetail);
  app.use('/api', listExams);
  app.use('/api', examSubmissions);
  app.use('/api', exportSubmissions);
  app.use('/api', examAnalysis);
  app.use('/api', getPublicExam);
  app.use('/api', startExam);
  app.use('/api', submitExam);

  app.use('/api', submitAssignment);
  app.use('/api', meAssignments);
  app.use('/api', listLabs);
  app.use('/api', updateLab);
  app.use('/api', listMaterials);
  app.use('/api', createMaterial);
  // Register /materials/order before /materials/:id so "order" is not treated as an id.
  app.use('/api', reorderMaterials);
  app.use('/api', updateMaterial);
  app.use('/api', removeMaterial);
  app.use('/api', getDashboard);
  app.use('/api', (_req, res) => createReply(res, 404, { error: 'Not found' }));

  if (hasFrontendBuild) {
    app.get('/{*splat}', (_req, res) => res.sendFile(path.join(FRONTEND_DIST, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
