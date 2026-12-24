import Joi from 'joi';
import { Router } from 'express';
import { In } from 'typeorm';
import { createReply, type LabWithMaterials, type Material } from 'portal-shared';
import { requireSignedIn } from '../../middleware/auth';
import { LabEntity, MaterialEntity } from '../../schemas';
import { getActiveSemester } from '../../util/semester';

const querySchema = Joi.object({
  semester_id: Joi.number().integer().min(1).messages({
    'number.base': 'semester_id must be a positive integer',
    'number.integer': 'semester_id must be a positive integer',
    'number.min': 'semester_id must be a positive integer',
  }),
}).unknown(true);

const router = Router();

router.get('/labs', requireSignedIn, async (req, res) => {
  const { db } = req.app.locals;
  const { error, value } = querySchema.validate(req.query ?? {}, { abortEarly: true });
  if (error) return createReply(res, 400, { error: error.details[0].message });

  const semesterId = (value.semester_id as number | undefined) ?? (await getActiveSemester(db))?.id;
  if (semesterId === undefined) return createReply(res, 200, { data: [] as LabWithMaterials[] });

  const labs = await db.getRepository(LabEntity).find({
    where: { semester_id: semesterId },
    order: { number: 'ASC' },
  });
  if (labs.length === 0) return createReply(res, 200, { data: [] as LabWithMaterials[] });

  const materials = await db.getRepository(MaterialEntity).find({
    where: { lab_id: In(labs.map((lab) => lab.id)) },
    order: { position: 'ASC', id: 'ASC' },
  });
  const byLab = new Map<number, Material[]>();
  for (const m of materials) {
    if (m.lab_id === null) continue;
    const list = byLab.get(m.lab_id) ?? [];
    list.push(m);
    byLab.set(m.lab_id, list);
  }

  return createReply(res, 200, {
    data: labs.map((lab): LabWithMaterials => ({ ...lab, materials: byLab.get(lab.id) ?? [] })),
  });
});

export default router;
