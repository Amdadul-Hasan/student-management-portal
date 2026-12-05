import { Router } from 'express';
import { createReply, type Section, type Student } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { StudentEntity } from '../../schemas';

const router = Router();

router.get('/students', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const { section } = req.query;
  const students = db.getRepository(StudentEntity);
  const rows: Student[] = typeof section === 'string' && section
    ? await students.find({ where: { section: section as Section }, order: { roll_number: 'ASC' } })
    : await students.find({ order: { section: 'ASC', roll_number: 'ASC' } });

  return createReply(res, 200, { data: rows });
});

export default router;
