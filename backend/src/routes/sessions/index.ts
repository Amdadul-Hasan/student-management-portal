import { Router } from 'express';
import type { Knex } from 'knex';
import create from './create';
import close from './close';
import list from './list';
import get from './get';

export default function sessionsRoutes(db: Knex): Router {
  const router = Router();

  router.use('/', create(db));
  router.use('/', close(db));
  router.use('/', list(db));
  router.use('/', get(db));

  return router;
}
