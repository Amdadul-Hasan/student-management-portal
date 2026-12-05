import { Router } from 'express';
import type { Knex } from 'knex';
import create from './create';
import list from './list';
import submissions from './submissions';
import getPublic from './get-public';
import submit from './submit';

// Order matters: '/exams/:id/submissions' must be registered before '/exams/:token'.
export default function examsRoutes(db: Knex): Router {
  const router = Router();

  router.use('/', create(db));
  router.use('/', list(db));
  router.use('/', submissions(db));
  router.use('/', getPublic(db));
  router.use('/', submit(db));

  return router;
}
