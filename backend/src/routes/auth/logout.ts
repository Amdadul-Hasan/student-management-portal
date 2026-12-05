import { Router } from 'express';
import { createReply } from 'portal-shared';

const router = Router();

router.post('/logout', (req, res) => {
  req.session.destroy((destroyErr) => {
    if (destroyErr) {
      return createReply(res, 500, { error: 'Logout failed' });
    }

    createReply(res, 200, { data: { ok: true } });
  });
});

export default router;
