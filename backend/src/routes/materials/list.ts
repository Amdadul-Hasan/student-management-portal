import { Router } from 'express';
import { IsNull } from 'typeorm';
import { createReply, type Material } from 'portal-shared';
import { requireSignedIn } from '../../middleware/auth';
import { MaterialEntity } from '../../schemas';

const router = Router();

router.get('/materials', requireSignedIn, async (req, res) => {
  const { db } = req.app.locals;
  const rows: Material[] = await db.getRepository(MaterialEntity).find({
    where: { lab_id: IsNull() },
    order: { position: 'ASC', id: 'ASC' },
  });

  return createReply(res, 200, { data: rows });
});

export default router;
