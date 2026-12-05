import { Router } from 'express';
import type { Knex } from 'knex';
import { createReply, type SessionListItem } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';

export default function list(db: Knex): Router {
  const router = Router();

  router.get('/sessions', requireAdmin, async (_req, res) => {
    // Counts come from correlated subqueries; id DESC breaks ties between sessions started in the same second.
    const data: SessionListItem[] = await db('sessions')
      .select(
        'sessions.*',
        db('attendance').count('*').where('attendance.session_id', db.ref('sessions.id')).as('present_count'),
        db('students').count('*').where('students.section', db.ref('sessions.section')).as('total_students'),
      )
      .orderBy([{ column: 'started_at', order: 'desc' }, { column: 'id', order: 'desc' }]);

    return createReply(res, 200, { data });
  });

  return router;
}
