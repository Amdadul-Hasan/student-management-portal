import { Router } from 'express';
import { createReply, type ExamPublic, type Question } from 'portal-shared';
import { ExamEntity } from '../../schemas';
import { notOpenYet } from '../../util/exam-timer';

const router = Router();

router.get('/exams/:token', async (req, res) => {
  const { db } = req.app.locals;
  const exam = await db.getRepository(ExamEntity).findOneBy({ share_token: req.params.token });

  if (!exam) return createReply(res, 404, { error: 'Exam not found' });

  // Questions and story stay hidden until the exam opens, so the link can be shared early.
  if (notOpenYet(exam.starts_at)) {
    const data: ExamPublic = { title: exam.title, questions: [], starts_at: exam.starts_at, ends_at: exam.ends_at, story: null };
    return createReply(res, 200, { data });
  }

  // Answer keys never leave the server.
  const questions = (JSON.parse(exam.questions) as Question[]).map((q) => ({
    question: q.question,
    options: q.options,
    marks: q.marks,
  }));
  const data: ExamPublic = { title: exam.title, questions, starts_at: exam.starts_at, ends_at: exam.ends_at, story: exam.story };

  return createReply(res, 200, { data });
});

export default router;
