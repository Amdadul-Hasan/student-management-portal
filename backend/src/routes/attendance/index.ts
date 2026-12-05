import { Router } from 'express';
import type { Knex } from 'knex';
import status from './status';
import mark from './mark';

export default function attendanceRoutes(db: Knex): Router {
  const router = Router();

  router.use('/', status(db));
  router.use('/', mark(db));

  return router;
}
