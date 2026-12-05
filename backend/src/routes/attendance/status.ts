import { Router } from 'express';
import type { Knex } from 'knex';
import { createReply, type AttendanceStatus, type Session } from 'portal-shared';

export default function status(db: Knex): Router {
  const router = Router();

  // Public: students check this before marking attendance.
  router.get('/attendance/status', async (_req, res) => {
    const session: Session | undefined = await db('sessions').where({ status: 'active' }).first();
    const data: AttendanceStatus = session
      ? { active: true, section: session.section, max_marks: session.max_marks, started_at: session.started_at }
      : { active: false };

    return createReply(res, 200, { data });
  });

  return router;
}
