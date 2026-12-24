import { Router } from 'express';
import { createReply, type OkResult } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { SemesterEntity } from '../../schemas';
import { toId } from '../../util/id';

const router = Router();

router.patch('/semesters/:id/archive', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const id = toId(req.params.id);
  if (!Number.isSafeInteger(id)) return createReply(res, 404, { error: 'Semester not found' });

  const semesters = db.getRepository(SemesterEntity);
  const { affected } = await semesters.update({ id, is_active: false }, { is_archived: true });

  if (affected === 0) {
    if (!(await semesters.existsBy({ id }))) {
      return createReply(res, 404, { error: 'Semester not found' });
    }
    return createReply(res, 409, { error: 'Activate another semester first' });
  }

  const data: OkResult = { ok: true };
  return createReply(res, 200, { data });
});

export default router;
