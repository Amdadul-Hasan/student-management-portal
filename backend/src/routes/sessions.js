const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { SECTIONS } = require('../lib/sections');

module.exports = function sessionsRoutes(db) {
  const router = express.Router();

  router.post('/sessions', requireAuth, (req, res) => {
    const { section, max_marks } = req.body || {};
    if (!SECTIONS.includes(section) || !Number.isFinite(max_marks) || max_marks <= 0) {
      return res.status(400).json({ error: 'A valid section and a positive max_marks are required' });
    }
    const active = db.prepare("SELECT id FROM sessions WHERE status = 'active'").get();
    if (active) {
      return res.status(409).json({ error: 'A session is already active. Close it before starting a new one.' });
    }
    const info = db.prepare("INSERT INTO sessions (section, max_marks, status) VALUES (?, ?, 'active')").run(section, max_marks);
    res.status(201).json({ id: info.lastInsertRowid, section, max_marks, status: 'active' });
  });

  router.patch('/sessions/:id/close', requireAuth, (req, res) => {
    const info = db.prepare("UPDATE sessions SET status = 'closed', closed_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'active'")
      .run(req.params.id);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'No active session with that id' });
    }
    res.json({ ok: true });
  });

  router.get('/sessions', requireAuth, (req, res) => {
    const sessions = db.prepare('SELECT * FROM sessions ORDER BY started_at DESC').all();
    const withCounts = sessions.map((s) => {
      const presentCount = db.prepare('SELECT COUNT(*) AS c FROM attendance WHERE session_id = ?').get(s.id).c;
      const totalStudents = db.prepare('SELECT COUNT(*) AS c FROM students WHERE section = ?').get(s.section).c;
      return { ...s, present_count: presentCount, total_students: totalStudents };
    });
    res.json(withCounts);
  });

  router.get('/sessions/:id', requireAuth, (req, res) => {
    const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(req.params.id);
    if (!session) return res.status(404).json({ error: 'Session not found' });
    const students = db.prepare('SELECT * FROM students WHERE section = ? ORDER BY roll_number').all(session.section);
    const presentIds = new Set(
      db.prepare('SELECT student_id FROM attendance WHERE session_id = ?').all(session.id).map((r) => r.student_id)
    );
    const present = students.filter((s) => presentIds.has(s.id)).map((s) => s.roll_number);
    const absent = students.filter((s) => !presentIds.has(s.id)).map((s) => s.roll_number);
    res.json({ ...session, present, absent });
  });

  return router;
};
