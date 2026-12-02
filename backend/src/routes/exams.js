const express = require('express');
const rateLimit = require('express-rate-limit');
const { requireAuth } = require('../middleware/auth');
const { validateQuestions, gradeSubmission } = require('../lib/grading');
const { generateToken } = require('../lib/token');

// 200/min per-IP is generous enough to absorb a whole class (20-25
// students) behind shared campus NAT finishing an exam around the same
// time, while still meaningfully bounded.
const submitLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({ error: 'Too many requests, please try again shortly' }),
});

// Secondary, identity-scoped limiter: 200/min per-IP alone is loose enough
// that one client could rapidly sweep many different roll numbers against
// the same exam to enumerate which ones exist or have already submitted.
// This limiter is keyed by roll_number instead of IP, so a real student
// submitting their own exam once is unaffected, but probing many roll
// numbers quickly gets throttled per-identity. Falls back to the IP when
// roll_number is missing so the limiter always has a key.
const submitPerRollLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const roll = req.body && req.body.roll_number;
    return roll ? `roll:${String(roll)}` : `ip:${req.ip}`;
  },
  handler: (req, res) => res.status(429).json({ error: 'Too many requests, please try again shortly' }),
});

module.exports = function examsRoutes(db) {
  const router = express.Router();

  router.post('/exams', requireAuth, (req, res) => {
    const { title, questions } = req.body || {};
    if (!title || typeof title !== 'string') {
      return res.status(400).json({ error: 'title is required' });
    }
    const result = validateQuestions(questions);
    if (!result.valid) return res.status(400).json({ error: result.error });

    const token = generateToken();
    const info = db.prepare('INSERT INTO exams (title, questions, share_token) VALUES (?, ?, ?)')
      .run(title, JSON.stringify(questions), token);
    res.status(201).json({ id: info.lastInsertRowid, title, share_token: token });
  });

  router.get('/exams', requireAuth, (req, res) => {
    const exams = db.prepare('SELECT id, title, share_token, created_at FROM exams ORDER BY created_at DESC').all();
    const withCounts = exams.map((e) => {
      const count = db.prepare('SELECT COUNT(*) AS c FROM exam_submissions WHERE exam_id = ?').get(e.id).c;
      return { ...e, submission_count: count };
    });
    res.json(withCounts);
  });

  router.get('/exams/:id/submissions', requireAuth, (req, res) => {
    const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(req.params.id);
    if (!exam) return res.status(404).json({ error: 'Exam not found' });
    const rows = db.prepare(
      `SELECT s.roll_number, s.name, es.score, es.submitted_at
       FROM exam_submissions es JOIN students s ON s.id = es.student_id
       WHERE es.exam_id = ? ORDER BY s.roll_number`
    ).all(exam.id);
    res.json(rows);
  });

  router.get('/exams/:token', (req, res) => {
    const exam = db.prepare('SELECT * FROM exams WHERE share_token = ?').get(req.params.token);
    if (!exam) return res.status(404).json({ error: 'Exam not found' });
    const questions = JSON.parse(exam.questions).map((q) => ({ question: q.question, options: q.options, marks: q.marks }));
    res.json({ title: exam.title, questions });
  });

  router.post('/exams/:token/submit', submitLimiter, submitPerRollLimiter, (req, res) => {
    const { roll_number, answers } = req.body || {};
    const exam = db.prepare('SELECT * FROM exams WHERE share_token = ?').get(req.params.token);
    if (!exam) return res.status(404).json({ error: 'Exam not found' });
    if (!roll_number) return res.status(400).json({ error: 'roll_number is required' });

    const student = db.prepare('SELECT * FROM students WHERE roll_number = ?').get(String(roll_number));
    if (!student) return res.status(404).json({ error: 'Roll number not found' });

    const existing = db.prepare('SELECT id FROM exam_submissions WHERE exam_id = ? AND student_id = ?').get(exam.id, student.id);
    if (existing) return res.status(409).json({ error: "You've already submitted this exam" });

    const questions = JSON.parse(exam.questions);
    const { score, maxScore } = gradeSubmission(questions, answers);

    try {
      db.prepare('INSERT INTO exam_submissions (exam_id, student_id, answers, score) VALUES (?, ?, ?, ?)')
        .run(exam.id, student.id, JSON.stringify(answers || []), score);
    } catch (err) {
      if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
        return res.status(409).json({ error: "You've already submitted this exam" });
      }
      throw err;
    }

    res.json({ score, max_score: maxScore });
  });

  return router;
};
