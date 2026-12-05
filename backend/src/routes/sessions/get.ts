import { Router } from 'express';
import type { Knex } from 'knex';
import { createReply, type Session, type SessionDetail } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';

export default function get(db: Knex): Router {
  const router = Router();

  router.get('/sessions/:id', requireAdmin, async (req, res) => {
    const session: Session | undefined = await db('sessions').where({ id: req.params.id }).first();

    if (!session) return createReply(res, 404, { error: 'Session not found' });

    const students: { roll_number: string; marked: number | null }[] = await db('students')
      .leftJoin('attendance', function () {
        this.on('attendance.student_id', 'students.id').andOnVal('attendance.session_id', session.id);
      })
      .where('students.section', session.section)
      .orderBy('students.roll_number')
      .select('students.roll_number', 'attendance.id as marked');

    const data: SessionDetail = {
      ...session,
      present: students.filter((s) => s.marked !== null).map((s) => s.roll_number),
      absent: students.filter((s) => s.marked === null).map((s) => s.roll_number),
    };

    return createReply(res, 200, { data });
  });

  return router;
}
