import { Router } from 'express';
import type { Knex } from 'knex';
import { createReply, type ExamListItem } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';

export default function list(db: Knex): Router {
  const router = Router();

  router.get('/exams', requireAdmin, async (_req, res) => {
    const count = db('exam_submissions').count('*').where('exam_id', db.ref('exams.id')).as('submission_count');
    const data: ExamListItem[] = await db('exams')
      .select('id', 'title', 'share_token', 'created_at', count)
      .orderBy('created_at', 'desc');

    return createReply(res, 200, { data });
  });

  return router;
}
