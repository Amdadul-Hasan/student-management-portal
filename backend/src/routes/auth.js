const express = require('express');
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');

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

function timingSafeEqual(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// Validate credentials at module load time (fail-closed)
const credentials = validateCredentials();

// Rate limiter for login route. Unlike the public attendance/exam-submit
// routes, this guards a single hardcoded admin account, so it stays tight —
// 10/min bounds brute-force attempts against one set of credentials. Only
// the JSON error body was in scope for the earlier "generous limits" fix.
const loginLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({ error: 'Too many requests, please try again shortly' }),
});

module.exports = function authRoutes() {
  const router = express.Router();

  router.post('/login', loginLimiter, (req, res) => {
    const { username, password } = req.body || {};
    const validUser = typeof username === 'string' && timingSafeEqual(username, credentials.username);
    const validPass = typeof password === 'string' && timingSafeEqual(password, credentials.password);
    if (!validUser || !validPass) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Regenerate session to prevent session fixation attacks
    req.session.regenerate((regenerateErr) => {
      if (regenerateErr) {
        return res.status(500).json({ error: 'Session regeneration failed' });
      }

      req.session.isAdmin = true;

      // Save session before responding
      req.session.save((saveErr) => {
        if (saveErr) {
          return res.status(500).json({ error: 'Session save failed' });
        }
        res.json({ ok: true });
      });
    });
  });

  router.post('/logout', (req, res) => {
    req.session.destroy((destroyErr) => {
      if (destroyErr) {
        return res.status(500).json({ error: 'Logout failed' });
      }
      res.json({ ok: true });
    });
  });

  router.get('/me', (req, res) => {
    res.json({ isAdmin: !!(req.session && req.session.isAdmin) });
  });

  return router;
};
