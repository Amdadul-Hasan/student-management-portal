import { Router } from 'express';
import { createReply, type OkResult } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { SessionEntity } from '../../schemas';
import { toId } from '../../util/id';

const router = Router();

router.patch('/sessions/:id/close', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const { affected } = await db.getRepository(SessionEntity).update(
    { id: toId(req.params.id), status: 'active' },
    { status: 'closed', closed_at: () => 'CURRENT_TIMESTAMP' },
  );

  if (affected === 0) {
    return createReply(res, 404, { error: 'No active session with that id' });
  }

  const data: OkResult = { ok: true };

  return createReply(res, 200, { data });
});

export default router;
