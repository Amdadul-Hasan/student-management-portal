import Joi from 'joi';
import { Router } from 'express';
import { createReply, type StartExamResult } from 'portal-shared';
import { ExamEntity, ExamSubmissionEntity, StudentEntity } from '../../schemas';
import { notOpenYet, remainingSeconds } from '../../util/exam-timer';
import { submitLimiter, submitPerRollLimiter } from './submit';

const bodySchema = Joi.object({
  roll_number: Joi.alternatives(Joi.string(), Joi.number().invalid(0)).required().messages({
    'any.required': 'roll_number is required',
    'alternatives.match': 'roll_number is required',
    'alternatives.types': 'roll_number is required',
    'string.empty': 'roll_number is required',
    'any.invalid': 'roll_number is required',
  }),
}).unknown(true);

const router = Router();

// Checks the roll number and that the exam is open, and returns the time left until it closes.
// Shares the submit limiters: it is also a public roll-number check.
router.post('/exams/:token/start', submitLimiter, submitPerRollLimiter, async (req, res) => {
  const { db } = req.app.locals;
  const exam = await db.getRepository(ExamEntity).findOneBy({ share_token: String(req.params.token) });

  if (!exam) return createReply(res, 404, { error: 'Exam not found' });

  const { error } = bodySchema.validate(req.body ?? {}, { abortEarly: true });

  if (error) return createReply(res, 400, { error: error.details[0].message });

  const student = await db.getRepository(StudentEntity).findOneBy({ roll_number: String(req.body.roll_number) });

  if (!student) return createReply(res, 404, { error: 'Roll number not found' });

  if (await db.getRepository(ExamSubmissionEntity).existsBy({ exam_id: exam.id, student_id: student.id })) {
    return createReply(res, 409, { error: "You've already submitted this exam" });
  }

  if (notOpenYet(exam.starts_at)) return createReply(res, 403, { error: 'This exam has not started yet' });

  const remaining = remainingSeconds(exam.ends_at);

  if (remaining !== null && remaining <= 0) return createReply(res, 403, { error: 'This exam has ended' });

  const data: StartExamResult = { remaining_seconds: remaining };

  return createReply(res, 200, { data });
});

export default router;
