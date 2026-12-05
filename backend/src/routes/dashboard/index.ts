import { Router } from 'express';
import type { Knex } from 'knex';
import get from './get';

export default function dashboardRoutes(db: Knex): Router {
  const router = Router();

  router.use('/', get(db));

  return router;
}
