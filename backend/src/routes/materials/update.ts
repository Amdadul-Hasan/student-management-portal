import Joi from 'joi';
import { Router } from 'express';
import { createReply, type Material } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { MaterialEntity } from '../../schemas';
import { toId } from '../../util/id';
import { materialFields } from './schema';

const updateMaterialSchema = Joi.object(materialFields).unknown(true);

const router = Router();

router.put('/materials/:id', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const { error, value } = updateMaterialSchema.validate(req.body ?? {}, {
    abortEarly: true,
    errors: { wrap: { label: false } },
  });

  if (error) return createReply(res, 400, { error: error.details[0].message });

  const id = toId(req.params.id);
  const materials = db.getRepository(MaterialEntity);
  const { affected } = await materials.update({ id }, {
    category: value.category,
    title: value.title,
    url: value.url,
  });

  if (affected === 0) return createReply(res, 404, { error: 'Material not found' });

  const updated: Material = await materials.findOneByOrFail({ id });

  return createReply(res, 200, { data: updated });
});

export default router;
