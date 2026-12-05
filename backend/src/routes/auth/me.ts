import { Router } from 'express';
import { createReply } from 'portal-shared';

export default function me(): Router {
  const router = Router();

  router.get('/me', (req, res) => {
    createReply(res, 200, { data: { is_admin: req.user.is_admin } });
  });

  return router;
}
