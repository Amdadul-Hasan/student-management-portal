import { Router } from 'express';
import { In } from 'typeorm';
import { createReply, type MyAttendanceResponse } from 'portal-shared';
import { requireStudent } from '../../middleware/auth';
import { AttendanceEntity, SessionEntity, StudentEntity } from '../../schemas';
import { closeExpiredSessions } from '../../util/active-session';

const router = Router();

router.get('/me/attendance', requireStudent, async (req, res) => {
  const studentId = req.user.student_id;

  if (typeof studentId !== 'number') {
    return createReply(res, 403, { error: 'Student account is not linked' });
  }

  const { db } = req.app.locals;
  await closeExpiredSessions(db);
  const student = await db.getRepository(StudentEntity).findOneBy({ id: studentId });

  if (!student) return createReply(res, 404, { error: 'Student not found' });

  const sessions = await db.getRepository(SessionEntity).find({
    where: { section: student.section, status: 'closed' },
    order: { started_at: 'DESC' },
  });
  const attendedIds = sessions.length
    ? new Set((await db.getRepository(AttendanceEntity).find({
      where: { student_id: student.id, session_id: In(sessions.map((session) => session.id)) },
    })).map((attendance) => attendance.session_id))
    : new Set<number>();
  const attended = attendedIds.size;
  const data: MyAttendanceResponse = {
    percentage: sessions.length ? Math.round((attended / sessions.length) * 100) : 0,
    held: sessions.length,
    attended,
    sessions: sessions.map((session) => ({
      session_id: session.id,
      name: session.name,
      started_at: session.started_at,
      status: attendedIds.has(session.id) ? 'present' : 'absent',
    })),
  };

  return createReply(res, 200, { data });
});

export default router;
