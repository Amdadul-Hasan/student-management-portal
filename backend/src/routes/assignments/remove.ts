import { Router } from 'express';
import { createReply, type DeleteAssignmentResult } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { AssignmentEntity } from '../../schemas';
import { toId } from '../../util/id';

const router = Router();

router.delete('/assignments/:id', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const id = toId(req.params.id);
  const { affected } = await db.getRepository(AssignmentEntity).delete({ id });

  if (affected === 0) return createReply(res, 404, { error: 'Assignment not found' });

  const data: DeleteAssignmentResult = { deleted: true };
  return createReply(res, 200, { data });
});

export default router;
