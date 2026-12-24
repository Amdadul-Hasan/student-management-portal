import { Router } from 'express';
import { createReply, type Semester } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { SemesterEntity } from '../../schemas';

const router = Router();

router.get('/semesters', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const semesters: Semester[] = await db.getRepository(SemesterEntity).find({
    order: { year: 'DESC', term: 'ASC' },
  });

  return createReply(res, 200, { data: semesters });
});

export default router;
