import Joi from 'joi';
import { Router } from 'express';
import { createReply } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { EnrollmentEntity, SemesterEntity } from '../../schemas';
import { getActiveSemester } from '../../util/semester';
import { toId } from '../../util/id';

const querySchema = Joi.object({
  semester_id: Joi.number().integer().min(1).messages({
    'number.base': 'semester_id must be a positive integer',
    'number.integer': 'semester_id must be a positive integer',
    'number.min': 'semester_id must be a positive integer',
  }),
}).unknown(true);

const router = Router();

router.delete('/students/:id', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const id = toId(req.params.id);
  const { error, value } = querySchema.validate(req.query ?? {}, { abortEarly: true });

  if (error) return createReply(res, 400, { error: error.details[0].message });

  const semesterId = (value.semester_id as number | undefined) ?? (await getActiveSemester(db))?.id;

  if (semesterId === undefined) {
    return createReply(res, 404, { error: 'No active semester' });
  }

  // Only the enrollment for this semester is removed. The student record, their
  // attendance, and their exam submissions stay — they may still be enrolled elsewhere.
  const { affected } = await db.getRepository(EnrollmentEntity).delete({ student_id: id, semester_id: semesterId });

  if ((affected ?? 0) === 0) return createReply(res, 404, { error: 'Student not found in this semester' });

  return createReply(res, 200, { data: { deleted: true as const } });
});

export default router;
