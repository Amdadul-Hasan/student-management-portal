import { Router } from 'express';
import { createReply, type DeleteMaterialResult } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { MaterialEntity } from '../../schemas';
import { toId } from '../../util/id';

const router = Router();

router.delete('/materials/:id', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const id = toId(req.params.id);
  const { affected } = await db.getRepository(MaterialEntity).delete({ id });

  if ((affected ?? 0) === 0) return createReply(res, 404, { error: 'Material not found' });

  const data: DeleteMaterialResult = { deleted: true };

  return createReply(res, 200, { data });
});

export default router;
