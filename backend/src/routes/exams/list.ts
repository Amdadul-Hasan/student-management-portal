import Joi from 'joi';
import { Router } from 'express';
import { createReply, type ExamListItem } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { ExamEntity, ExamSubmissionEntity } from '../../schemas';
import { getActiveSemester } from '../../util/semester';

const querySchema = Joi.object({
  semester_id: Joi.number().integer().positive(),
}).unknown(true);

const router = Router();

router.get('/exams', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const { error } = querySchema.validate(req.query, { abortEarly: true });

  if (error) return createReply(res, 400, { error: error.details[0].message });

  const semester_id = req.query.semester_id === undefined ? null : Number(req.query.semester_id);
  const targetSemester = semester_id !== null ? semester_id : (await getActiveSemester(db))?.id;

  const qb = db.getRepository(ExamEntity)
    .createQueryBuilder('e')
    .select('e.id', 'id')
    .addSelect('e.title', 'title')
    .addSelect('e.starts_at', 'starts_at')
    .addSelect('e.ends_at', 'ends_at')
    .addSelect('e.share_token', 'share_token')
    .addSelect('e.created_at', 'created_at')
    .addSelect('e.semester_id', 'semester_id')
    .addSelect(
      (sub) => sub.select('COUNT(*)').from(ExamSubmissionEntity, 'es').where('es.exam_id = e.id'),
      'submission_count',
    )
    .orderBy('e.created_at', 'DESC');

  if (targetSemester !== undefined && targetSemester !== null) {
    qb.where('e.semester_id = :semester_id', { semester_id: targetSemester });
  }

  const rows = await qb.getRawMany();
  const data: ExamListItem[] = rows.map((row) => ({ ...row, submission_count: Number(row.submission_count), semester_id: Number(row.semester_id) }));

  return createReply(res, 200, { data });
});

export default router;
