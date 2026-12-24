import { Router } from 'express';
import { createReply, parseQuestions, type Exam } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { ExamEntity } from '../../schemas';
import { toId } from '../../util/id';

const router = Router();

router.get('/exams/:id/detail', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const exam = await db.getRepository(ExamEntity).findOneBy({ id: toId(req.params.id) });

  if (!exam) return createReply(res, 404, { error: 'Exam not found' });

  const data: Exam = { ...exam, semester_id: exam.semester_id!, questions: parseQuestions(exam.questions) };
  return createReply(res, 200, { data });
});

export default router;
