const express = require('express');
const session = require('express-session');

const MIN_SESSION_SECRET_LENGTH = 16;

function resolveSessionSecret() {
  const secret = process.env.SESSION_SECRET;
  const isProduction = process.env.NODE_ENV === 'production';

  if (isProduction && (!secret || secret.length < MIN_SESSION_SECRET_LENGTH)) {
    throw new Error(
      `SESSION_SECRET must be set to a strong value (at least ${MIN_SESSION_SECRET_LENGTH} characters) in production`
    );
  }

  return secret || 'dev-secret-change-me';
}

function createApp(db) {
  const app = express();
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

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api', require('./routes/auth')());
  app.use('/api', require('./routes/students')(db));
  app.use('/api', require('./routes/sessions')(db));
  app.use('/api', require('./routes/attendance')(db));

  return app;
}

module.exports = { createApp };
