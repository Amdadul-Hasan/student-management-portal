import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { createReply, type MarkAttendanceResult } from 'portal-shared';
import { requireStudent } from '../../middleware/auth';
import { AttendanceEntity, StudentEntity } from '../../schemas';
import { findActiveSession } from '../../util/active-session';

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

router.post('/attendance/mark', attendanceLimiter, requireStudent, async (req, res) => {
  const { db } = req.app.locals;

  const session = await findActiveSession(db);

  if (!session) return createReply(res, 409, { error: 'No attendance session is currently active' });

  const studentId = req.user.student_id;

  if (typeof studentId !== 'number') return createReply(res, 403, { error: 'Student account is not linked' });

  const student = await db.getRepository(StudentEntity).findOneBy({ id: studentId });

  if (!student) return createReply(res, 404, { error: 'Student not found' });

  if (student.section !== session.section) {
    return createReply(res, 409, { error: 'You are not in the section currently running' });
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
