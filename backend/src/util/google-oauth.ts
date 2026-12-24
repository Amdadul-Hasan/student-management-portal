import crypto from 'crypto';
import type { Request } from 'express';
import { rateLimit } from 'express-rate-limit';
import { createReply } from 'portal-shared';
import { getGoogleConfig } from '../env';

export const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
export const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
export const VALID_ISSUERS = new Set(['https://accounts.google.com', 'accounts.google.com']);

// 60/min absorbs a lab section behind shared campus NAT (2 requests per OAuth flow).
export const googleAuthLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    createReply(res, 429, { error: 'Too many requests, please try again shortly' });
  },
});

export function timingSafeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);

  if (bufA.length !== bufB.length) return false;

  return crypto.timingSafeEqual(bufA, bufB);
}

export function saveSession(req: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.save((err) => (err ? reject(err) : resolve()));
  });
}

export function regenerateSession(req: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => (err ? reject(err) : resolve()));
  });
}

export function getConfiguredGoogleOAuth() {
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

export function decodeIdTokenClaims(idToken: string): Record<string, unknown> | null {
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
