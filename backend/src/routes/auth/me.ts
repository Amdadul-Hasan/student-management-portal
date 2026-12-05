import { Router } from 'express';
import { createReply } from 'portal-shared';

const router = Router();

router.get('/me', (req, res) => {
  createReply(res, 200, { data: { is_admin: req.user.is_admin } });
});

export default router;
