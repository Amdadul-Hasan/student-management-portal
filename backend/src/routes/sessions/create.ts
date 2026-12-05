import Joi from 'joi';
import { Router } from 'express';
import type { Knex } from 'knex';
import { SECTIONS, createReply, type CreateSessionResult, type Section, type SessionInput } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';

const bodySchema = Joi.object<SessionInput>({
  section: Joi.string().valid(...SECTIONS).required(),
  max_marks: Joi.number().positive().required(),
});

export default function create(db: Knex): Router {
  const router = Router();

  router.post('/sessions', requireAdmin, async (req, res) => {
    const { error, value } = bodySchema.validate(req.body ?? {}, { abortEarly: true });

    if (error) return createReply(res, 400, { error: error.details[0].message });

    const active = await db('sessions').where({ status: 'active' }).first('id');

    if (active) {
      return createReply(res, 409, { error: 'A session is already active. Close it before starting a new one.' });
    }

    const [id] = await db('sessions').insert({ section: value.section, max_marks: value.max_marks, status: 'active' });
    const data: CreateSessionResult = { id, section: value.section as Section, max_marks: value.max_marks, status: 'active' };

    return createReply(res, 201, { data });
  });

  return router;
}
