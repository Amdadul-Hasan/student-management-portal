import { Router } from 'express';
import { createReply, type ExamListItem } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { ExamEntity, ExamSubmissionEntity } from '../../schemas';

const router = Router();

router.get('/exams', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const rows = await db.getRepository(ExamEntity)
    .createQueryBuilder('e')
    .select('e.id', 'id')
    .addSelect('e.title', 'title')
    .addSelect('e.starts_at', 'starts_at')
    .addSelect('e.ends_at', 'ends_at')
    .addSelect('e.share_token', 'share_token')
    .addSelect('e.created_at', 'created_at')
    .addSelect(
      (sub) => sub.select('COUNT(*)').from(ExamSubmissionEntity, 'es').where('es.exam_id = e.id'),
      'submission_count',
    )
    .orderBy('e.created_at', 'DESC')
    .getRawMany();
  const data: ExamListItem[] = rows.map((row) => ({ ...row, submission_count: Number(row.submission_count) }));

  return createReply(res, 200, { data });
});

export default router;
