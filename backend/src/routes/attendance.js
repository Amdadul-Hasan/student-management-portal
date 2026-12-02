const express = require('express');
const rateLimit = require('express-rate-limit');

// 200/min is generous enough to absorb a whole class (20-25 students)
// behind shared campus NAT marking attendance around the same time, while
// still meaningfully bounded.
const attendanceLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({ error: 'Too many requests, please try again shortly' }),
});

module.exports = function attendanceRoutes(db) {
  const router = express.Router();

  router.get('/attendance/status', (req, res) => {
    const session = db.prepare("SELECT * FROM sessions WHERE status = 'active'").get();
    if (!session) return res.json({ active: false });
    res.json({ active: true, section: session.section, max_marks: session.max_marks, started_at: session.started_at });
  });

  router.post('/attendance/mark', attendanceLimiter, (req, res) => {
    const { roll_number } = req.body || {};
    if (!roll_number) return res.status(400).json({ error: 'roll_number is required' });

    const session = db.prepare("SELECT * FROM sessions WHERE status = 'active'").get();
    if (!session) return res.status(409).json({ error: 'No attendance session is currently active' });

    const student = db.prepare('SELECT * FROM students WHERE roll_number = ?').get(String(roll_number));
    if (!student) return res.status(404).json({ error: 'Roll number not found' });
    if (student.section !== session.section) {
      return res.status(409).json({ error: "This roll number isn't in the section currently running" });
    }

    db.prepare('INSERT OR IGNORE INTO attendance (session_id, student_id) VALUES (?, ?)').run(session.id, student.id);
    res.json({ ok: true, roll_number: student.roll_number });
  });

  return router;
};
