import Joi from 'joi';
import { Router } from 'express';
import type { Knex } from 'knex';
import { createReply, type DashboardRow, type ExamRow, type Question } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';

// An unknown section is not an error: it just matches no students.
const querySchema = Joi.object({
  section: Joi.string().allow(''),
}).unknown(true);

export default function get(db: Knex): Router {
  const router = Router();

  router.get('/dashboard', requireAdmin, async (req, res) => {
    const { error } = querySchema.validate(req.query, { abortEarly: true });

    if (error) return createReply(res, 400, { error: error.details[0].message });

    const section = req.query.section as string | undefined;
    const students = section
      ? await db('students').where('section', section).orderBy('roll_number')
      : await db('students').orderBy(['section', 'roll_number']);

    // One grouped query per number instead of one query per student.
    const sessionRows = await db('sessions').select('section').count('* as c').groupBy('section');
    const presentRows = await db('attendance').select('student_id').count('* as c').groupBy('student_id');
    const scoreRows = await db('exam_submissions').select('student_id').sum('score as total').groupBy('student_id');
    const sessionsBySection = new Map(sessionRows.map((r) => [r.section, Number(r.c)]));
    const presentByStudent = new Map(presentRows.map((r) => [r.student_id, Number(r.c)]));
    const scoreByStudent = new Map(scoreRows.map((r) => [r.student_id, Number(r.total)]));

    const exams = await db<ExamRow>('exams').select('questions');
    const totalPossible = exams.reduce((sum, e) => {
      const questions: Question[] = JSON.parse(e.questions);

      return sum + questions.reduce((s, q) => s + q.marks, 0);
    }, 0);

    const data: DashboardRow[] = students.map((s) => {
      const sessionsTotal = sessionsBySection.get(s.section) ?? 0;
      const sessionsPresent = presentByStudent.get(s.id) ?? 0;

      return {
        roll_number: s.roll_number,
        name: s.name,
        section: s.section,
        sessions_present: sessionsPresent,
        sessions_total: sessionsTotal,
        attendance_pct: sessionsTotal > 0 ? Math.round((sessionsPresent / sessionsTotal) * 100) : 0,
        total_score: scoreByStudent.get(s.id) ?? 0,
        total_possible: totalPossible,
      };
    });

    return createReply(res, 200, { data });
  });

  return router;
}
