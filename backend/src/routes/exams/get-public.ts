import { Router } from 'express';
import type { Knex } from 'knex';
import { createReply, type ExamPublic, type ExamRow, type Question } from 'portal-shared';

export default function getPublic(db: Knex): Router {
  const router = Router();

  router.get('/exams/:token', async (req, res) => {
    const exam = await db<ExamRow>('exams').where('share_token', req.params.token).first();

    if (!exam) return createReply(res, 404, { error: 'Exam not found' });

    // Answer keys never leave the server.
    const questions = (JSON.parse(exam.questions) as Question[]).map((q) => ({
      question: q.question,
      options: q.options,
      marks: q.marks,
    }));
    const data: ExamPublic = { title: exam.title, questions };

    return createReply(res, 200, { data });
  });

  return router;
}
