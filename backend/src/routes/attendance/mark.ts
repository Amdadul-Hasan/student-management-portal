import Joi from 'joi';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { createReply, type MarkAttendanceResult } from 'portal-shared';
import { AttendanceEntity, StudentEntity } from '../../schemas';
import { findActiveSession } from '../../util/active-session';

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

const router = Router();

// Public: students mark themselves present without logging in.
router.post('/attendance/mark', attendanceLimiter, async (req, res) => {
  const { db } = req.app.locals;
  const { error, value } = bodySchema.validate(req.body ?? {}, { abortEarly: true });

  if (error) return createReply(res, 400, { error: error.details[0].message });

  const rollNumber = String(value.roll_number);
  const session = await findActiveSession(db);

  if (!session) return createReply(res, 409, { error: 'No attendance session is currently active' });

  const student = await db.getRepository(StudentEntity).findOneBy({ roll_number: rollNumber });

  if (!student) return createReply(res, 404, { error: 'Roll number not found' });

  if (student.section !== session.section) {
    return createReply(res, 409, { error: "This roll number isn't in the section currently running" });
  }

  await db.getRepository(AttendanceEntity)
    .createQueryBuilder()
    .insert()
    .values({ session_id: session.id, student_id: student.id })
    .orIgnore()
    .execute();

  const data: MarkAttendanceResult = { ok: true, roll_number: student.roll_number };

  return createReply(res, 200, { data });
});

export default router;
