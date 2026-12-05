import crypto from 'crypto';
import Joi from 'joi';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { createReply } from 'portal-shared';

// Shape check only. Whatever fails here still answers 401 Invalid credentials
// so the client never learns which field was wrong.
const loginSchema = Joi.object({
  username: Joi.string().required(),
  password: Joi.string().required(),
}).unknown(true);

function validateCredentials() {
  const username = process.env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD;

  if (!username || username.length === 0) {
    throw new Error('ADMIN_USERNAME environment variable must be set to a non-empty value');
  }
  if (!password || password.length === 0) {
    throw new Error('ADMIN_PASSWORD environment variable must be set to a non-empty value');
  }

  return { username, password };
}

function timingSafeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// Validate credentials at module load time (fail-closed)
const credentials = validateCredentials();

// Rate limiter for login route. Unlike the public attendance/exam-submit
// routes, this guards a single hardcoded admin account, so it stays tight:
// 10/min bounds brute-force attempts against one set of credentials. Only
// the JSON error body was in scope for the earlier "generous limits" fix.
const loginLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    createReply(res, 429, { error: 'Too many requests, please try again shortly' });
  },
});

export default function login(): Router {
  const router = Router();

  router.post('/login', loginLimiter, (req, res) => {
    const { error, value } = loginSchema.validate(req.body ?? {}, { abortEarly: true });

    if (error) return createReply(res, 401, { error: 'Invalid credentials' });

    const validUser = timingSafeEqual(value.username, credentials.username);
    const validPass = timingSafeEqual(value.password, credentials.password);

    if (!validUser || !validPass) {
      return createReply(res, 401, { error: 'Invalid credentials' });
    }

    // Regenerate session to prevent session fixation attacks
    req.session.regenerate((regenerateErr) => {
      if (regenerateErr) {
        return createReply(res, 500, { error: 'Session regeneration failed' });
      }

      req.session.is_admin = true;

      // Save session before responding
      req.session.save((saveErr) => {
        if (saveErr) {
          return createReply(res, 500, { error: 'Session save failed' });
        }

        createReply(res, 200, { data: { ok: true } });
      });
    });
  });

  return router;
}
