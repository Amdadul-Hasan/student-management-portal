import { Router } from 'express';
import { createReply } from 'portal-shared';

const router = Router();

router.get('/me', (req, res) => {
  createReply(res, 200, { data: { role: req.user.role, user_id: req.user.user_id } });
});

export default router;
