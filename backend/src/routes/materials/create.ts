import Joi from 'joi';
import { Router } from 'express';
import { createReply, type Material } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { LabEntity, MaterialEntity } from '../../schemas';
import { materialFields } from './schema';

const createMaterialSchema = Joi.object({
  lab_id: Joi.number().integer().min(1).allow(null).required(),
  ...materialFields,
}).unknown(true);

const router = Router();

router.post('/materials', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const { error, value } = createMaterialSchema.validate(req.body ?? {}, {
    abortEarly: true,
    errors: { wrap: { label: false } },
  });
  if (error) return createReply(res, 400, { error: error.details[0].message });

  const labId: number | null = value.lab_id;
  if (labId !== null && !(await db.getRepository(LabEntity).findOneBy({ id: labId }))) {
    return createReply(res, 400, { error: 'Lab does not exist' });
  }

  const created: Material = await db.transaction(async (manager) => {
    const rows: { maxPos: number | null }[] = labId === null
      ? await manager.query('SELECT MAX(position) AS maxPos FROM materials WHERE lab_id IS NULL')
      : await manager.query('SELECT MAX(position) AS maxPos FROM materials WHERE lab_id = ?', [labId]);
    const maxPos = rows[0]?.maxPos;
    const position = maxPos === null || maxPos === undefined ? 0 : Number(maxPos) + 1;
    const repo = manager.getRepository(MaterialEntity);
    const result = await repo.insert({
      lab_id: labId,
      category: value.category,
      title: value.title,
      url: value.url,
      position,
    });
    return repo.findOneByOrFail({ id: result.identifiers[0].id });
  });

  return createReply(res, 201, { data: created });
});

export default router;
