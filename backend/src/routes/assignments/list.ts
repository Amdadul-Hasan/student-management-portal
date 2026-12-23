import Joi from 'joi';
import { Router } from 'express';
import { createReply } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { AssignmentEntity } from '../../schemas';
import { getActiveSemester } from '../../util/semester';

const querySchema = Joi.object({
  semester_id: Joi.number().integer().min(1).messages({
    'number.base': 'semester_id must be a positive integer',
    'number.integer': 'semester_id must be a positive integer',
    'number.min': 'semester_id must be a positive integer',
  }),
}).unknown(true);

const router = Router();

router.get('/assignments', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const { error, value } = querySchema.validate(req.query ?? {}, { abortEarly: true });

  if (error) return createReply(res, 400, { error: error.details[0].message });

  const semesterId = value.semester_id as number | undefined
    ?? (await getActiveSemester(db))?.id;

  if (semesterId === undefined) {
    return createReply(res, 404, { error: 'No active semester' });
  }

  const rows = await db.getRepository(AssignmentEntity).find({
    where: { semester_id: semesterId },
    order: { due_at: 'ASC', id: 'ASC' },
  });

  return createReply(res, 200, { data: rows });
});

export default router;
