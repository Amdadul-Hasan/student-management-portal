import express, { type ErrorRequestHandler, type Express } from 'express';
import session from 'express-session';
import type { Knex } from 'knex';
import { createReply } from 'portal-shared';
import { authenticate } from './middleware/auth';
import { createRouters } from './routes';

const MIN_SESSION_SECRET_LENGTH = 16;

function resolveSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  const isProduction = process.env.NODE_ENV === 'production';

  if (isProduction && (!secret || secret.length < MIN_SESSION_SECRET_LENGTH)) {
    throw new Error(
      `SESSION_SECRET must be set to a strong value (at least ${MIN_SESSION_SECRET_LENGTH} characters) in production`,
    );
  }

  return secret || 'dev-secret-change-me';
}

// Global error handler (must have exactly 4 parameters)
const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);

  // body-parser's express.json() throws a SyntaxError with
  // type === 'entity.parse.failed' for malformed JSON bodies; that's a
  // genuine client error and should stay a 400. Everything else that
  // reaches this handler is unexpected, so default to 500 instead of
  // misreporting a server fault as a client error.
  if (err.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    // Don't log the raw error here: body-parser attaches the offending
    // request body to this error (err.body), which can contain sensitive
    // data submitted by the client. Log only safe, non-content fields.
    console.error('JSON parse failure:', { name: err.name, type: err.type });
    createReply(res, 400, { error: 'Invalid request' });
    return;
  }

  // An unexpected server fault (disk full, DB locked, a TypeError, ...).
  // Log the full stack here, this is exactly the case where we want
  // detail, and it isn't attacker-controlled request content.
  console.error(err.stack || err);

  const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 600
    ? err.status
    : Number.isInteger(err.statusCode) && err.statusCode >= 400 && err.statusCode < 600
      ? err.statusCode
      : 500;
  createReply(res, status, { error: status === 500 ? 'Internal server error' : 'Invalid request' });
};

export function createApp(db: Knex): Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());
  app.use(session({
    secret: resolveSessionSecret(),
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    },
  }));
  app.use(authenticate);

  app.get('/api/health', (_req, res) => {
    createReply(res, 200, { data: { ok: true } });
  });
  for (const router of createRouters(db)) app.use('/api', router);

  // Catch-all JSON 404 for unmatched /api/* routes, so the frontend's
  // request() helper (which always expects JSON) never hits Express's
  // default HTML 404 page. Must come after all real route mounts above
  // and before the error handler below (it isn't itself an error handler).
  app.use('/api', (_req, res) => {
    createReply(res, 404, { error: 'Not found' });
  });

  app.use(errorHandler);

  return app;
}
