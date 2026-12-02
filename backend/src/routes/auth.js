const express = require('express');
const crypto = require('crypto');

function timingSafeEqual(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

module.exports = function authRoutes() {
  const router = express.Router();

  router.post('/login', (req, res) => {
    const { username, password } = req.body || {};
    const expectedUser = process.env.ADMIN_USERNAME || '';
    const expectedPass = process.env.ADMIN_PASSWORD || '';
    const validUser = typeof username === 'string' && timingSafeEqual(username, expectedUser);
    const validPass = typeof password === 'string' && timingSafeEqual(password, expectedPass);
    if (!validUser || !validPass) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    req.session.isAdmin = true;
    res.json({ ok: true });
  });

  router.post('/logout', (req, res) => {
    req.session.destroy(() => res.json({ ok: true }));
  });

  router.get('/me', (req, res) => {
    res.json({ isAdmin: !!(req.session && req.session.isAdmin) });
  });

  return router;
};
