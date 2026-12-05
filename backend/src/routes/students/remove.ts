import { Router } from 'express';
import type { Knex } from 'knex';
import { createReply } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';

export default function remove(db: Knex): Router {
  const router = Router();

  router.delete('/students/:id', requireAdmin, async (req, res) => {
    const { id } = req.params;

    // Attendance and exam submissions reference the student, so they go with it.
    const deleted = await db.transaction(async (trx) => {
      await trx('exam_submissions').where({ student_id: id }).del();
      await trx('attendance').where({ student_id: id }).del();

      const count: number = await trx('students').where({ id }).del();

      return count;
    });

    if (deleted === 0) return createReply(res, 404, { error: 'Student not found' });

    return createReply(res, 200, { data: { deleted: true as const } });
  });

  return router;
}
