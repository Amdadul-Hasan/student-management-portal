import Joi from 'joi';
import { Router } from 'express';
import { IsNull } from 'typeorm';
import { createReply, type Material } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { MaterialEntity } from '../../schemas';

const reorderSchema = Joi.object({
  lab_id: Joi.number().integer().min(1).allow(null).required(),
  material_ids: Joi.array().items(Joi.number().integer().min(1)).required(),
}).unknown(true);

const router = Router();

router.put('/materials/order', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const { error, value } = reorderSchema.validate(req.body ?? {}, {
    abortEarly: true,
    errors: { wrap: { label: false } },
  });
  if (error) return createReply(res, 400, { error: error.details[0].message });

  const labId: number | null = value.lab_id;
  const materialIds: number[] = value.material_ids;

  const result = await db.transaction(async (manager): Promise<Material[] | null> => {
    const repo = manager.getRepository(MaterialEntity);
    const where = labId === null ? { lab_id: IsNull() } : { lab_id: labId };
    const existingIds = new Set((await repo.find({ where, select: { id: true } })).map((m) => m.id));
    const requestedIds = new Set(materialIds);

    if (
      requestedIds.size !== materialIds.length
      || requestedIds.size !== existingIds.size
      || materialIds.some((id) => !existingIds.has(id))
    ) {
      return null;
    }

    for (const [position, id] of materialIds.entries()) {
      await repo.update({ id }, { position });
    }
    return repo.find({ where, order: { position: 'ASC', id: 'ASC' } });
  });

  if (result === null) return createReply(res, 400, { error: 'material_ids must match the materials in this group' });
  return createReply(res, 200, { data: result });
});

export default router;
