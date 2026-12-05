import { Router } from 'express';
import type { Knex } from 'knex';
import { createReply, type Student } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';

export default function list(db: Knex): Router {
  const router = Router();

  router.get('/students', requireAdmin, async (req, res) => {
    const { section } = req.query;
    const rows: Student[] = typeof section === 'string' && section
      ? await db('students').where({ section }).orderBy('roll_number')
      : await db('students').orderBy([{ column: 'section' }, { column: 'roll_number' }]);

    return createReply(res, 200, { data: rows });
  });

  return router;
}
