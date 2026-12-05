import { Router } from 'express';
import { createReply, type SessionListItem } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { AttendanceEntity, SessionEntity, StudentEntity } from '../../schemas';
import { closeExpiredSessions } from '../../util/active-session';

const router = Router();

router.get('/sessions', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  await closeExpiredSessions(db);

  // Counts come from correlated subqueries; id DESC breaks ties between sessions started in the same second.
  const rows = await db.getRepository(SessionEntity)
    .createQueryBuilder('s')
    .addSelect(
      (sub) => sub.select('COUNT(*)').from(AttendanceEntity, 'a').where('a.session_id = s.id'),
      'present_count',
    )
    .addSelect(
      (sub) => sub.select('COUNT(*)').from(StudentEntity, 'st').where('st.section = s.section'),
      'total_students',
    )
    .orderBy('s.started_at', 'DESC')
    .addOrderBy('s.id', 'DESC')
    .getRawAndEntities();
  const data: SessionListItem[] = rows.entities.map((session, i) => ({
    ...session,
    present_count: Number(rows.raw[i].present_count),
    total_students: Number(rows.raw[i].total_students),
  }));

  return createReply(res, 200, { data });
});

export default router;
