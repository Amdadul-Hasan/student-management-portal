import { Router } from 'express';
import { createReply, type AttendanceStatus } from 'portal-shared';
import { AttendanceEntity, StudentEntity } from '../../schemas';
import { findActiveSession } from '../../util/active-session';

const router = Router();

// Public: students check this before marking attendance.
router.get('/attendance/status', async (req, res) => {
  const { db } = req.app.locals;
  const session = await findActiveSession(db);

  if (!session) return createReply(res, 200, { data: { active: false } satisfies AttendanceStatus });

  // Counts only, never roll numbers: this endpoint is public.
  const present_count = await db.getRepository(AttendanceEntity).countBy({ session_id: session.id });
  const total_students = await db.getRepository(StudentEntity).countBy({ section: session.section });
  const data: AttendanceStatus = {
    active: true,
    section: session.section,
    max_marks: session.max_marks,
    started_at: session.started_at,
    expires_at: session.expires_at,
    present_count,
    total_students,
  };

  return createReply(res, 200, { data });
});

export default router;
