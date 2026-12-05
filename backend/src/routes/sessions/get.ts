import { Router } from 'express';
import { createReply, type Session, type SessionDetail } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { AttendanceEntity, SessionEntity, StudentEntity } from '../../schemas';
import { closeExpiredSessions } from '../../util/active-session';
import { toId } from '../../util/id';

const router = Router();

router.get('/sessions/:id', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  await closeExpiredSessions(db);

  const session: Session | null = await db.getRepository(SessionEntity).findOneBy({ id: toId(req.params.id) });

  if (!session) return createReply(res, 404, { error: 'Session not found' });

  const students: { roll_number: string; marked: number | null }[] = await db.getRepository(StudentEntity)
    .createQueryBuilder('s')
    .leftJoin(AttendanceEntity, 'a', 'a.student_id = s.id AND a.session_id = :sessionId', { sessionId: session.id })
    .where('s.section = :section', { section: session.section })
    .orderBy('s.roll_number')
    .select('s.roll_number', 'roll_number')
    .addSelect('a.id', 'marked')
    .getRawMany();

  const data: SessionDetail = {
    ...session,
    present: students.filter((s) => s.marked !== null).map((s) => s.roll_number),
    absent: students.filter((s) => s.marked === null).map((s) => s.roll_number),
  };

  return createReply(res, 200, { data });
});

export default router;
