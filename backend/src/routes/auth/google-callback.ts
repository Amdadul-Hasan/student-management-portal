import { Router } from 'express';
import { createReply } from 'portal-shared';
import { UserEntity } from '../../schemas';
import {
  GOOGLE_TOKEN_URL,
  VALID_ISSUERS,
  decodeIdTokenClaims,
  getConfiguredGoogleOAuth,
  googleAuthLimiter,
  regenerateSession,
  saveSession,
  timingSafeEqual,
} from '../../util/google-oauth';

const router = Router();

router.get('/auth/google/callback', googleAuthLimiter, async (req, res) => {
  const config = getConfiguredGoogleOAuth();

  if (!config) {
    return createReply(res, 503, { error: 'Google sign-in is not configured' });
  }

  const expectedState = req.session.oauth_state;
  const hadState = expectedState !== undefined;
  delete req.session.oauth_state;

  // Persist state removal immediately so a failed or replayed callback cannot reuse it.
  if (hadState) {
    try {
      await saveSession(req);
    } catch {
      return res.redirect(302, '/login?error=google_failed');
    }
  }

  const queryState = typeof req.query.state === 'string' ? req.query.state : '';

  if (!expectedState || !queryState || !timingSafeEqual(queryState, expectedState)) {
    return res.redirect(302, '/login?error=invalid_state');
  }

  if (req.query.error !== undefined) {
    return res.redirect(302, '/login?error=google_denied');
  }

  const code = typeof req.query.code === 'string' ? req.query.code : '';

  if (!code) {
    return res.redirect(302, '/login?error=google_failed');
  }

  let tokenPayload: { id_token?: unknown };
  try {
    const tokenRes = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: config.redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      return res.redirect(302, '/login?error=google_failed');
    }

    tokenPayload = (await tokenRes.json()) as { id_token?: unknown };
  } catch {
    return res.redirect(302, '/login?error=google_failed');
  }

  if (typeof tokenPayload?.id_token !== 'string') {
    return res.redirect(302, '/login?error=google_failed');
  }

  const claims = decodeIdTokenClaims(tokenPayload.id_token);

  if (!claims) {
    return res.redirect(302, '/login?error=google_failed');
  }

  if (claims.aud !== config.clientId || typeof claims.iss !== 'string' || !VALID_ISSUERS.has(claims.iss)) {
    return res.redirect(302, '/login?error=google_failed');
  }

  if (typeof claims.exp === 'number' && claims.exp * 1000 < Date.now()) {
    return res.redirect(302, '/login?error=google_failed');
  }

  if (claims.email_verified !== true) {
    return res.redirect(302, '/login?error=email_not_verified');
  }

  const googleSub = typeof claims.sub === 'string' ? claims.sub.trim() : '';
  const email = typeof claims.email === 'string' ? claims.email.trim() : '';
  const name = typeof claims.name === 'string' && claims.name.trim() ? claims.name.trim() : email;

  if (!googleSub || !email) {
    return res.redirect(302, '/login?error=google_failed');
  }

  const userRepo = req.app.locals.db.getRepository(UserEntity);
  let user = await userRepo.findOneBy({ google_sub: googleSub });

  if (user) {
    if (user.email !== email || user.name !== name) {
      user.email = email;
      user.name = name;

      try {
        await userRepo.save(user);
      } catch (err) {
        if ((err as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE') {
          return res.redirect(302, '/login?error=google_failed');
        }

        throw err;
      }
    }
  } else {
    const created = userRepo.create({
      google_sub: googleSub,
      email,
      name,
      role: 'student',
      student_id: null,
    });

    try {
      user = await userRepo.save(created);
    } catch (err) {
      if ((err as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE') {
        const existing = await userRepo.findOneBy({ google_sub: googleSub });

        if (!existing) {
          return res.redirect(302, '/login?error=google_failed');
        }

        user = existing;
      } else {
        throw err;
      }
    }
  }

  try {
    await regenerateSession(req);
    req.session.role = 'student';
    req.session.user_id = user.id;
    await saveSession(req);
  } catch {
    return res.redirect(302, '/login?error=google_failed');
  }

  return res.redirect(302, '/');
});

export default router;
