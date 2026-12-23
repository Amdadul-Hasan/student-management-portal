import { Router } from 'express';
import { createReply } from 'portal-shared';
import { StudentEntity, UserEntity } from '../../schemas';

const router = Router();

router.get('/me', async (req, res) => {
  if (req.user.role !== 'student' || typeof req.user.user_id !== 'number') {
    return createReply(res, 200, { data: { is_admin: req.user.is_admin } });
  }

  const { db } = req.app.locals;
  const user = await db.getRepository(UserEntity).findOneBy({ id: req.user.user_id });
  const student = user?.student_id
    ? await db.getRepository(StudentEntity).findOneBy({ id: user.student_id })
    : null;

  return createReply(res, 200, {
    data: {
      is_admin: false,
      role: 'student',
      student: student
        ? { roll_number: student.roll_number, name: student.name, section: student.section }
        : null,
    },
  });
});

export default router;
