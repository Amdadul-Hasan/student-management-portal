import Joi from 'joi';
import { Router } from 'express';
import type { Knex } from 'knex';
import rateLimit from 'express-rate-limit';
import { createReply, type MarkAttendanceResult, type Session } from 'portal-shared';

const bodySchema = Joi.object({
  roll_number: Joi.alternatives()
    .try(Joi.string().messages({ 'string.empty': 'roll_number is required' }), Joi.number())
    .required()
    .messages({ 'any.required': 'roll_number is required', 'alternatives.match': 'roll_number is required' }),
});

// 200/min is generous enough to absorb a whole class (20-25 students)
// behind shared campus NAT marking attendance around the same time, while
// still meaningfully bounded.
const attendanceLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    createReply(res, 429, { error: 'Too many requests, please try again shortly' });
  },
});

export default function mark(db: Knex): Router {
  const router = Router();

  // Public: students mark themselves present without logging in.
  router.post('/attendance/mark', attendanceLimiter, async (req, res) => {
    const { error, value } = bodySchema.validate(req.body ?? {}, { abortEarly: true });

    if (error) return createReply(res, 400, { error: error.details[0].message });

    const rollNumber = String(value.roll_number);
    const session: Session | undefined = await db('sessions').where({ status: 'active' }).first();

    if (!session) return createReply(res, 409, { error: 'No attendance session is currently active' });

    const student = await db('students').where({ roll_number: rollNumber }).first();

    if (!student) return createReply(res, 404, { error: 'Roll number not found' });

    if (student.section !== session.section) {
      return createReply(res, 409, { error: "This roll number isn't in the section currently running" });
    }

    await db('attendance')
      .insert({ session_id: session.id, student_id: student.id })
      .onConflict(['session_id', 'student_id'])
      .ignore();

    const data: MarkAttendanceResult = { ok: true, roll_number: student.roll_number };

    return createReply(res, 200, { data });
  });

  return router;
}
