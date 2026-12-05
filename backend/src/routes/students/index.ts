import { Router } from 'express';
import type { Knex } from 'knex';
import list from './list';
import create from './create';
import bulkCreate from './bulk-create';
import update from './update';
import remove from './remove';

export default function studentsRoutes(db: Knex): Router {
  const router = Router();

  router.use('/', list(db));
  router.use('/', bulkCreate(db));
  router.use('/', create(db));
  router.use('/', update(db));
  router.use('/', remove(db));

  return router;
}
