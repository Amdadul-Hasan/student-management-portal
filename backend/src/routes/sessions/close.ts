import { Router } from 'express';
import type { Knex } from 'knex';
import { createReply, type OkResult } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';

export default function close(db: Knex): Router {
  const router = Router();

  router.patch('/sessions/:id/close', requireAdmin, async (req, res) => {
    const changes = await db('sessions')
      .where({ id: req.params.id, status: 'active' })
      .update({ status: 'closed', closed_at: db.fn.now() });

    if (changes === 0) {
      return createReply(res, 404, { error: 'No active session with that id' });
    }

    const data: OkResult = { ok: true };

    return createReply(res, 200, { data });
  });

  return router;
}
