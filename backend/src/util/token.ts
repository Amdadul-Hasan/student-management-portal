import crypto from 'crypto';

// Backend only: uses node crypto, so it must not live in portal-shared (the frontend bundles that).
export function generateToken(): string {
  return crypto.randomBytes(12).toString('base64url');
}
