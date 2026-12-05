import { Router } from 'express';
import type { Knex } from 'knex';
import login from './login';
import logout from './logout';
import me from './me';

export default function authRoutes(_db: Knex): Router {
  const router = Router();

  router.use('/', login());
  router.use('/', logout());
  router.use('/', me());

  return router;
}
