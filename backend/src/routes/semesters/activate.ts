import { Router } from 'express';
import { createReply, type OkResult } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { toId } from '../../util/id';
import { ArchivedSemesterError, SemesterNotFoundError, setActiveSemester } from '../../util/semester';

const router = Router();

router.patch('/semesters/:id/activate', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const id = toId(req.params.id);
  if (!Number.isSafeInteger(id)) return createReply(res, 404, { error: 'Semester not found' });

  try {
    await setActiveSemester(db, id);
  } catch (err) {
    if (err instanceof SemesterNotFoundError) {
      return createReply(res, 404, { error: 'Semester not found' });
    }
    if (err instanceof ArchivedSemesterError) {
      return createReply(res, 409, { error: err.message });
    }
    throw err;
  }

  const data: OkResult = { ok: true };
  return createReply(res, 200, { data });
});

export default router;
