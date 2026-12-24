import { Router } from 'express';
import { createReply } from 'portal-shared';
import { GOOGLE_AUTH_URL, getConfiguredGoogleOAuth, googleAuthLimiter, saveSession } from '../../util/google-oauth';
import { generateToken } from '../../util/token';

const router = Router();

router.get('/auth/google', googleAuthLimiter, async (req, res) => {
  const config = getConfiguredGoogleOAuth();

  if (!config) {
    return createReply(res, 503, { error: 'Google sign-in is not configured' });
  }

  const state = generateToken();
  req.session.oauth_state = state;

  try {
    await saveSession(req);
  } catch {
    return createReply(res, 500, { error: 'Session save failed' });
  }

  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
  });

  return res.redirect(302, `${GOOGLE_AUTH_URL}?${params.toString()}`);
});

export default router;
