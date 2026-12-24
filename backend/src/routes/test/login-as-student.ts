import Joi from 'joi';
import { Router } from 'express';
import { createReply } from 'portal-shared';
import { StudentEntity, UserEntity } from '../../schemas';

const bodySchema = Joi.object({
  roll_number: Joi.alternatives().try(Joi.string().trim().min(1), Joi.number()).optional(),
}).unknown(false);

const router = Router();

router.post('/test/login-as-student', async (req, res) => {
  const { error, value } = bodySchema.validate(req.body ?? {}, { abortEarly: true });

  if (error) return createReply(res, 400, { error: error.details[0].message });

  const { db } = req.app.locals;
  const students = db.getRepository(StudentEntity);
  const users = db.getRepository(UserEntity);
  const rollNumber = value.roll_number === undefined ? null : String(value.roll_number);
  const student = rollNumber ? await students.findOneBy({ roll_number: rollNumber }) : null;

  if (rollNumber && !student) return createReply(res, 404, { error: 'Student not found' });

  const googleSub = student ? `test-${student.roll_number}` : 'test-unlinked-student';
  let user = student
    ? await users.findOneBy({ student_id: student.id })
    : await users.findOneBy({ google_sub: googleSub });

  if (!user) {
    user = users.create({
      google_sub: googleSub,
      email: student ? `student-${student.roll_number}@example.com` : 'unlinked-student@example.com',
      name: student?.name ?? 'Unlinked Test Student',
      role: 'student',
      student_id: student?.id ?? null,
    });
    await users.save(user);
  }

  req.session.regenerate((regenerateError) => {
    if (regenerateError) return createReply(res, 500, { error: 'Session regeneration failed' });

    req.session.role = 'student';
    req.session.user_id = user.id;

    req.session.save((saveError) => {
      if (saveError) return createReply(res, 500, { error: 'Session save failed' });

      return createReply(res, 200, { data: { ok: true } });
    });
  });
});

export default router;
