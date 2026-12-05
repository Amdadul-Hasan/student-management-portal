import { Router } from 'express';
import { createReply, type ExamSubmissionRow } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { ExamEntity, ExamSubmissionEntity, StudentEntity } from '../../schemas';
import { toId } from '../../util/id';

const router = Router();

router.get('/exams/:id/submissions', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const exam = await db.getRepository(ExamEntity).findOneBy({ id: toId(req.params.id) });

  if (!exam) return createReply(res, 404, { error: 'Exam not found' });

  const data: ExamSubmissionRow[] = await db.getRepository(ExamSubmissionEntity)
    .createQueryBuilder('es')
    .innerJoin(StudentEntity, 's', 's.id = es.student_id')
    .where('es.exam_id = :examId', { examId: exam.id })
    .orderBy('s.roll_number')
    .select('s.roll_number', 'roll_number')
    .addSelect('s.name', 'name')
    .addSelect('es.score', 'score')
    .addSelect('es.submitted_at', 'submitted_at')
    .getRawMany();

  return createReply(res, 200, { data });
});

export default router;
