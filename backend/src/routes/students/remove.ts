import { Router } from 'express';
import { createReply } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { AttendanceEntity, ExamSubmissionEntity, StudentEntity } from '../../schemas';
import { toId } from '../../util/id';

const router = Router();

router.delete('/students/:id', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const id = toId(req.params.id);

  // Attendance and exam submissions reference the student, so they go with it.
  // ponytail: the sqlite driver has one shared connection, so two overlapping transactions fail and a failed
  // one also rolls back writes from other requests made meanwhile. Fine for rare admin deletes; revisit if not.
  const deleted = await db.transaction(async (manager) => {
    await manager.delete(ExamSubmissionEntity, { student_id: id });
    await manager.delete(AttendanceEntity, { student_id: id });

    const { affected } = await manager.delete(StudentEntity, { id });

    return affected ?? 0;
  });

  if (deleted === 0) return createReply(res, 404, { error: 'Student not found' });

  return createReply(res, 200, { data: { deleted: true as const } });
});

export default router;
