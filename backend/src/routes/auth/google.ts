import crypto from 'crypto';
import { Router, type Request } from 'express';
import { rateLimit } from 'express-rate-limit';
import { createReply } from 'portal-shared';
import { getGoogleConfig } from '../../env';
import { UserEntity } from '../../schemas';
import { generateToken } from '../../util/token';

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const VALID_ISSUERS = new Set(['https://accounts.google.com', 'accounts.google.com']);

// 60/min absorbs a lab section behind shared campus NAT (2 requests per OAuth flow).
const googleAuthLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    createReply(res, 429, { error: 'Too many requests, please try again shortly' });
  },
});

function timingSafeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);

  if (bufA.length !== bufB.length) return false;

  return crypto.timingSafeEqual(bufA, bufB);
}

function saveSession(req: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.save((err) => (err ? reject(err) : resolve()));
  });
}

function regenerateSession(req: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => (err ? reject(err) : resolve()));
  });
}

function getConfiguredGoogleOAuth() {
  const { clientId, clientSecret, redirectUri } = getGoogleConfig();
  const trimmedClientId = clientId?.trim();
  const trimmedClientSecret = clientSecret?.trim();
  const trimmedRedirectUri = redirectUri?.trim();

  if (!trimmedClientId || !trimmedClientSecret || !trimmedRedirectUri) return null;

  return {
    clientId: trimmedClientId,
    clientSecret: trimmedClientSecret,
    redirectUri: trimmedRedirectUri,
  };
}

function decodeIdTokenClaims(idToken: string): Record<string, unknown> | null {
  const parts = idToken.split('.');

  if (parts.length !== 3 || !parts[1]) return null;

  try {
    const json = Buffer.from(parts[1], 'base64url').toString('utf8');
    const parsed: unknown = JSON.parse(json);

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;

    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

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
