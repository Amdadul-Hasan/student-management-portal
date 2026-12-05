import Joi from 'joi';
import { Router } from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import type { Knex } from 'knex';
import { createReply, gradeSubmission, type ExamRow, type Question, type SubmitExamResult } from 'portal-shared';

const bodySchema = Joi.object({
  // old behavior: any truthy value is accepted and stringified
  roll_number: Joi.alternatives(Joi.string(), Joi.number().invalid(0)).required().messages({
    'any.required': 'roll_number is required',
    'alternatives.match': 'roll_number is required',
    'alternatives.types': 'roll_number is required',
    'string.empty': 'roll_number is required',
    'any.invalid': 'roll_number is required',
  }),
  // answers[i] is the chosen option index, or null for an unanswered question
  answers: Joi.array().items(Joi.number().integer().allow(null)).allow(null),
}).unknown(true);

// 200/min per-IP is generous enough to absorb a whole class (20-25
// students) behind shared campus NAT finishing an exam around the same
// time, while still meaningfully bounded.
const submitLimiter = rateLimit({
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
const submitPerRollLimiter = rateLimit({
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

export default function submit(db: Knex): Router {
  const router = Router();

  router.post('/exams/:token/submit', submitLimiter, submitPerRollLimiter, async (req, res) => {
    const exam = await db<ExamRow>('exams').where('share_token', req.params.token).first();

    if (!exam) return createReply(res, 404, { error: 'Exam not found' });

    const { error } = bodySchema.validate(req.body ?? {}, { abortEarly: true });

    if (error) return createReply(res, 400, { error: error.details[0].message });

    const { roll_number, answers } = req.body;
    const student = await db('students').where('roll_number', String(roll_number)).first();

    if (!student) return createReply(res, 404, { error: 'Roll number not found' });

    const existing = await db('exam_submissions').where({ exam_id: exam.id, student_id: student.id }).first('id');

    if (existing) return createReply(res, 409, { error: "You've already submitted this exam" });

    const questions: Question[] = JSON.parse(exam.questions);
    const { score, maxScore } = gradeSubmission(questions, answers);

    try {
      await db('exam_submissions').insert({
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

  return router;
}
