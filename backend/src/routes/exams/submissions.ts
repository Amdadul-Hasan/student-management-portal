import { Router } from 'express';
import type { Knex } from 'knex';
import { createReply, type ExamSubmissionRow } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';

export default function submissions(db: Knex): Router {
  const router = Router();

  router.get('/exams/:id/submissions', requireAdmin, async (req, res) => {
    const exam = await db('exams').where('id', req.params.id).first();

    if (!exam) return createReply(res, 404, { error: 'Exam not found' });

    const data: ExamSubmissionRow[] = await db('exam_submissions as es')
      .join('students as s', 's.id', 'es.student_id')
      .where('es.exam_id', exam.id)
      .orderBy('s.roll_number')
      .select('s.roll_number', 's.name', 'es.score', 'es.submitted_at');

    return createReply(res, 200, { data });
  });

  return router;
}
