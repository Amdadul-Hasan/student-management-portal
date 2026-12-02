const express = require('express');
const { requireAuth } = require('../middleware/auth');

module.exports = function dashboardRoutes(db) {
  const router = express.Router();

  router.get('/dashboard', requireAuth, (req, res) => {
    const { section } = req.query;
    const students = section
      ? db.prepare('SELECT * FROM students WHERE section = ? ORDER BY roll_number').all(section)
      : db.prepare('SELECT * FROM students ORDER BY section, roll_number').all();

    const totalSessionsStmt = db.prepare('SELECT COUNT(*) AS c FROM sessions WHERE section = ?');
    const presentStmt = db.prepare('SELECT COUNT(*) AS c FROM attendance WHERE student_id = ?');
    const examTotalStmt = db.prepare('SELECT COALESCE(SUM(score), 0) AS total_score FROM exam_submissions WHERE student_id = ?');

    const allExams = db.prepare('SELECT questions FROM exams').all();
    const totalPossible = allExams.reduce((sum, e) => {
      const qs = JSON.parse(e.questions);
      return sum + qs.reduce((s, q) => s + q.marks, 0);
    }, 0);

    const result = students.map((s) => {
      const sessionsTotal = totalSessionsStmt.get(s.section).c;
      const sessionsPresent = presentStmt.get(s.id).c;
      const totalScore = examTotalStmt.get(s.id).total_score;
      return {
        roll_number: s.roll_number,
        name: s.name,
        section: s.section,
        sessions_present: sessionsPresent,
        sessions_total: sessionsTotal,
        attendance_pct: sessionsTotal > 0 ? Math.round((sessionsPresent / sessionsTotal) * 100) : 0,
        total_score: totalScore,
        total_possible: totalPossible,
      };
    });
    res.json(result);
  });

  return router;
};
