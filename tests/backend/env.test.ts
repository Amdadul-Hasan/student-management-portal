
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getGoogleConfig } from '../../backend/src/env';

describe('getGoogleConfig', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('returns undefined fields and an empty domain list when variables are unset', () => {
    vi.stubEnv('GOOGLE_CLIENT_ID', undefined);
    vi.stubEnv('GOOGLE_CLIENT_SECRET', undefined);
    vi.stubEnv('GOOGLE_REDIRECT_URI', undefined);
    vi.stubEnv('ALLOWED_EMAIL_DOMAINS', undefined);

    expect(getGoogleConfig()).toEqual({
      clientId: undefined,
      clientSecret: undefined,
      redirectUri: undefined,
      allowedEmailDomains: [],
    });
  });

  it('returns the configured Google OAuth values', () => {
    vi.stubEnv('GOOGLE_CLIENT_ID', 'your-client-id.apps.googleusercontent.com');
    vi.stubEnv('GOOGLE_CLIENT_SECRET', 'your-client-secret');
    vi.stubEnv(
      'GOOGLE_REDIRECT_URI',
      'http://localhost:5173/api/auth/google/callback',
    );
    vi.stubEnv('ALLOWED_EMAIL_DOMAINS', 'example.edu');

    expect(getGoogleConfig()).toEqual({
      clientId: 'your-client-id.apps.googleusercontent.com',
      clientSecret: 'your-client-secret',
      redirectUri: 'http://localhost:5173/api/auth/google/callback',
      allowedEmailDomains: ['example.edu'],
    });
  });

  it('trims and lowercases comma-separated email domains', () => {
    vi.stubEnv('ALLOWED_EMAIL_DOMAINS', ' Example.edu , other.edu ');

    expect(getGoogleConfig().allowedEmailDomains).toEqual([
      'example.edu',
      'other.edu',
    ]);
  });

  it('removes empty entries from the domain list', () => {
    vi.stubEnv('ALLOWED_EMAIL_DOMAINS', ',example.edu,, ,other.edu,');

    expect(getGoogleConfig().allowedEmailDomains).toEqual([
      'example.edu',
      'other.edu',
    ]);
  });

  it('returns an empty domain list for an empty string', () => {
    vi.stubEnv('ALLOWED_EMAIL_DOMAINS', '');

    expect(getGoogleConfig().allowedEmailDomains).toEqual([]);
  });

  it('returns an empty domain list for whitespace-only input', () => {
    vi.stubEnv('ALLOWED_EMAIL_DOMAINS', '   ');

    expect(getGoogleConfig().allowedEmailDomains).toEqual([]);
  });

  it('reads environment variables at call time', () => {
    vi.stubEnv('GOOGLE_CLIENT_ID', 'first-client-id');
    expect(getGoogleConfig().clientId).toBe('first-client-id');

    vi.stubEnv('GOOGLE_CLIENT_ID', 'second-client-id');
    expect(getGoogleConfig().clientId).toBe('second-client-id');
  });
});
