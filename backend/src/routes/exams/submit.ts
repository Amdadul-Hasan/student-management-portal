import Joi from 'joi';
import { Router } from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { createReply, gradeSubmission, parseQuestions, type SubmitExamResult } from 'portal-shared';
import { ExamEntity, ExamSubmissionEntity, StudentEntity } from '../../schemas';
import { SUBMIT_GRACE_SECONDS, notOpenYet, remainingSeconds } from '../../util/exam-timer';

const bodySchema = Joi.object({
  // old behavior: any truthy value is accepted and stringified
  roll_number: Joi.alternatives(Joi.string(), Joi.number().invalid(0)).required().messages({
    'any.required': 'roll_number is required',
    'alternatives.match': 'roll_number is required',
    'alternatives.types': 'roll_number is required',
    'string.empty': 'roll_number is required',
    'any.invalid': 'roll_number is required',
  }),
  // answers[i] is an index, an index list, or null for an unanswered question
  answers: Joi.array().items(
    Joi.alternatives().try(
      Joi.number().integer(),
      Joi.array().items(Joi.number().integer()),
      Joi.valid(null),
    ),
  ).allow(null),
}).unknown(true);

// 200/min per-IP is generous enough to absorb a whole class (20-25
// students) behind shared campus NAT finishing an exam around the same
// time, while still meaningfully bounded.
export const submitLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 200,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    createReply(res, 429, { error: 'Too many requests, please try again shortly' });
  },
});

// Secondary, identity-scoped limiter: 200/min per-IP alone is loose enough
// that one client could rapidly sweep many different roll numbers against
// the same exam to enumerate which ones exist or have already submitted.
// This limiter is keyed by roll_number instead of IP, so a real student
// submitting their own exam once is unaffected, but probing many roll
// numbers quickly gets throttled per-identity. Falls back to the IP when
// roll_number is missing so the limiter always has a key.
export const submitPerRollLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    // req.body is undefined in Express 5 when no body was parsed
    const roll = req.body?.roll_number;
    return roll ? `roll:${String(roll)}` : `ip:${ipKeyGenerator(req.ip ?? '')}`;
  },
  handler: (_req, res) => {
    createReply(res, 429, { error: 'Too many requests, please try again shortly' });
  },
});

const router = Router();

router.post('/exams/:token/submit', submitLimiter, submitPerRollLimiter, async (req, res) => {
  const { db } = req.app.locals;
  const exam = await db.getRepository(ExamEntity).findOneBy({ share_token: String(req.params.token) });

  if (!exam) return createReply(res, 404, { error: 'Exam not found' });

  const { error } = bodySchema.validate(req.body ?? {}, { abortEarly: true });

  if (error) return createReply(res, 400, { error: error.details[0].message });

  const { roll_number, answers } = req.body;
  const student = await db.getRepository(StudentEntity).findOneBy({ roll_number: String(roll_number) });

  if (!student) return createReply(res, 404, { error: 'Roll number not found' });

  const submissions = db.getRepository(ExamSubmissionEntity);

  if (await submissions.existsBy({ exam_id: exam.id, student_id: student.id })) return createReply(res, 409, { error: "You've already submitted this exam" });

  if (notOpenYet(exam.starts_at)) return createReply(res, 403, { error: 'This exam has not started yet' });

  const remaining = remainingSeconds(exam.ends_at);

  if (remaining !== null && remaining < -SUBMIT_GRACE_SECONDS) return createReply(res, 403, { error: 'Time is up for this exam' });

  const questions = parseQuestions(exam.questions);
  const { score, maxScore } = gradeSubmission(questions, answers);

  try {
    await submissions.insert({
      exam_id: exam.id,
      student_id: student.id,
      answers: JSON.stringify(answers || []),
      score,
    });
  } catch (err) {
    if ((err as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return createReply(res, 409, { error: "You've already submitted this exam" });
    }

    throw err;
  }

  const data: SubmitExamResult = { score, max_score: maxScore };

  return createReply(res, 200, { data });
});

export default router;
