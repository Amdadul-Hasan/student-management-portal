import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import type { DataSource } from 'typeorm';
import { createDb } from '../../../backend/src/db';
import { createApp } from '../../../backend/src/app';
import { UserEntity } from '../../../backend/src/schemas';
import { expectFailure, expectSuccess } from '../helpers';

const GOOGLE_ENV = {
  GOOGLE_CLIENT_ID: 'fake-client-id.apps.googleusercontent.com',
  GOOGLE_CLIENT_SECRET: 'fake-client-secret',
  GOOGLE_REDIRECT_URI: 'http://localhost:5173/api/auth/google/callback',
};

const STRONG_SECRET = 'a-sufficiently-long-production-secret';

function stubGoogleEnv(overrides: Partial<Record<keyof typeof GOOGLE_ENV, string | undefined>> = {}) {
  const values = { ...GOOGLE_ENV, ...overrides };

  for (const [key, value] of Object.entries(values)) {
    vi.stubEnv(key, value);
  }
}

function buildIdToken(claims: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');

  return `${header}.${payload}.fake-signature`;
}

function validClaims(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    sub: 'google-sub-1001',
    email: 'student.one@example.edu',
    email_verified: true,
    name: 'Student One',
    aud: GOOGLE_ENV.GOOGLE_CLIENT_ID,
    iss: 'https://accounts.google.com',
    exp: Math.floor(Date.now() / 1000) + 3600,
    ...overrides,
  };
}

function mockTokenExchange(idToken: string) {
  return vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify({ id_token: idToken }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
}

async function startOAuth(agent: ReturnType<typeof request.agent>) {
  const startRes = await agent.get('/api/auth/google');
  expect(startRes.status).toBe(302);
  const authUrl = new URL(startRes.headers.location);
  const state = authUrl.searchParams.get('state');
  expect(state).toBeTruthy();

  return { startRes, authUrl, state: state! };
}

let db: DataSource;
let app: Express;

beforeAll(async () => {
  db = await createDb(':memory:');
  app = createApp(db);
});

beforeEach(async () => {
  await db.getRepository(UserEntity).clear();
  stubGoogleEnv();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

afterAll(async () => {
  await db.destroy();
});

describe('GET /api/auth/google', () => {
  it('answers 503 when Google OAuth config is missing', async () => {
    stubGoogleEnv({ GOOGLE_CLIENT_ID: undefined });

    const res = await request(app).get('/api/auth/google');
    expectFailure(res, 503, 'Google sign-in is not configured');
  });

  it('redirects to Google with required OAuth parameters and stores state in the session', async () => {
    const agent = request.agent(app);
    const { startRes, authUrl, state } = await startOAuth(agent);

    expect(`${authUrl.origin}${authUrl.pathname}`).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(authUrl.searchParams.get('client_id')).toBe(GOOGLE_ENV.GOOGLE_CLIENT_ID);
    expect(authUrl.searchParams.get('redirect_uri')).toBe(GOOGLE_ENV.GOOGLE_REDIRECT_URI);
    expect(authUrl.searchParams.get('response_type')).toBe('code');
    expect(authUrl.searchParams.get('scope')).toBe('openid email profile');
    expect(state.length).toBeGreaterThanOrEqual(12);
    expect(startRes.headers['set-cookie']).toBeDefined();
  });
});

describe('GET /api/auth/google/callback', () => {
  it('answers 503 when Google OAuth config is missing', async () => {
    stubGoogleEnv({ GOOGLE_CLIENT_SECRET: undefined });

    const res = await request(app).get('/api/auth/google/callback?code=abc&state=xyz');
    expectFailure(res, 503, 'Google sign-in is not configured');
  });

  it('rejects missing state with invalid_state', async () => {
    const res = await request(app).get('/api/auth/google/callback?code=fake-code');

    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/login?error=invalid_state');
  });

  it('rejects wrong state and consumes the stored state', async () => {
    const agent = request.agent(app);
    const { state } = await startOAuth(agent);

    const wrongRes = await agent.get('/api/auth/google/callback?code=fake-code&state=wrong-state');
    expect(wrongRes.status).toBe(302);
    expect(wrongRes.headers.location).toBe('/login?error=invalid_state');

    const replayRes = await agent.get(`/api/auth/google/callback?code=fake-code&state=${encodeURIComponent(state)}`);
    expect(replayRes.status).toBe(302);
    expect(replayRes.headers.location).toBe('/login?error=invalid_state');
  });

  it('redirects with google_denied when Google sends an error', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const agent = request.agent(app);
    const { state } = await startOAuth(agent);

    const res = await agent.get(`/api/auth/google/callback?error=access_denied&state=${encodeURIComponent(state)}`);

    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/login?error=google_denied');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('redirects with google_failed when code is missing', async () => {
    const agent = request.agent(app);
    const { state } = await startOAuth(agent);

    const res = await agent.get(`/api/auth/google/callback?state=${encodeURIComponent(state)}`);

    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/login?error=google_failed');
  });

  it('redirects with google_failed when Google token endpoint returns an error response', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('bad request', { status: 400 }));
    const agent = request.agent(app);
    const { state } = await startOAuth(agent);

    const res = await agent.get(`/api/auth/google/callback?code=fake-code&state=${encodeURIComponent(state)}`);

    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/login?error=google_failed');
  });

  it('redirects with google_failed when token exchange rejects with a network error and consumes state', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('network down'));
    const agent = request.agent(app);
    const { state } = await startOAuth(agent);

    const firstRes = await agent.get(`/api/auth/google/callback?code=fake-code&state=${encodeURIComponent(state)}`);
    expect(firstRes.status).toBe(302);
    expect(firstRes.headers.location).toBe('/login?error=google_failed');

    const replayRes = await agent.get(`/api/auth/google/callback?code=fake-code&state=${encodeURIComponent(state)}`);
    expect(replayRes.status).toBe(302);
    expect(replayRes.headers.location).toBe('/login?error=invalid_state');
  });

  it('redirects with google_failed when aud or iss is invalid', async () => {
    for (const badClaims of [
      validClaims({ aud: 'some-other-client' }),
      validClaims({ iss: 'https://evil.example.com' }),
      validClaims({ exp: Math.floor(Date.now() / 1000) - 60 }),
    ]) {
      mockTokenExchange(buildIdToken(badClaims));
      const agent = request.agent(app);
      const { state } = await startOAuth(agent);

      const res = await agent.get(`/api/auth/google/callback?code=fake-code&state=${encodeURIComponent(state)}`);
      expect(res.status).toBe(302);
      expect(res.headers.location).toBe('/login?error=google_failed');
    }

    expect(await db.getRepository(UserEntity).count()).toBe(0);
  });

  it('rejects unverified email and creates no user row', async () => {
    mockTokenExchange(buildIdToken(validClaims({ email_verified: false })));
    const agent = request.agent(app);
    const { state } = await startOAuth(agent);

    const res = await agent.get(`/api/auth/google/callback?code=fake-code&state=${encodeURIComponent(state)}`);

    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/login?error=email_not_verified');
    expect(await db.getRepository(UserEntity).count()).toBe(0);
    expect(expectSuccess(await agent.get('/api/me'))).toEqual({ role: null, user_id: null });
  });

  it('creates a new student user, regenerates the session, and signs them in', async () => {
    const fetchSpy = mockTokenExchange(buildIdToken(validClaims({ iss: 'accounts.google.com' })));
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const agent = request.agent(app);
    const { startRes, state } = await startOAuth(agent);
    const initialCookie = String(startRes.headers['set-cookie']);

    const callbackRes = await agent.get(
      `/api/auth/google/callback?code=one-time-code&state=${encodeURIComponent(state)}`,
    );

    expect(callbackRes.status).toBe(302);
    expect(callbackRes.headers.location).toBe('/');
    expect(callbackRes.headers.location).not.toContain('student.one@example.edu');
    expect(String(callbackRes.headers['set-cookie'])).not.toBe(initialCookie);

    expect(fetchSpy).toHaveBeenCalledOnce();
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe('https://oauth2.googleapis.com/token');
    expect(init?.method).toBe('POST');
    const body = init?.body as URLSearchParams;
    expect(body.get('code')).toBe('one-time-code');
    expect(body.get('client_id')).toBe(GOOGLE_ENV.GOOGLE_CLIENT_ID);
    expect(body.get('client_secret')).toBe(GOOGLE_ENV.GOOGLE_CLIENT_SECRET);
    expect(body.get('redirect_uri')).toBe(GOOGLE_ENV.GOOGLE_REDIRECT_URI);
    expect(body.get('grant_type')).toBe('authorization_code');

    const users = await db.getRepository(UserEntity).find();
    expect(users).toHaveLength(1);
    expect(users[0]).toMatchObject({
      google_sub: 'google-sub-1001',
      email: 'student.one@example.edu',
      name: 'Student One',
      role: 'student',
      student_id: null,
    });

    expect(expectSuccess(await agent.get('/api/me'))).toEqual({
      role: 'student',
      user_id: users[0].id,
      student: null,
    });

    const allLogs = JSON.stringify([...logSpy.mock.calls, ...errSpy.mock.calls]);
    expect(allLogs).not.toContain('one-time-code');
    expect(allLogs).not.toContain(GOOGLE_ENV.GOOGLE_CLIENT_SECRET);
  });

  it('reuses the existing user row for a returning user and updates changed email and name', async () => {
    const firstAgent = request.agent(app);
    mockTokenExchange(buildIdToken(validClaims()));
    const firstStart = await startOAuth(firstAgent);
    const firstRes = await firstAgent.get(
      `/api/auth/google/callback?code=code-1&state=${encodeURIComponent(firstStart.state)}`,
    );
    expect(firstRes.status).toBe(302);
    expect(firstRes.headers.location).toBe('/');

    const created = await db.getRepository(UserEntity).findOneByOrFail({ google_sub: 'google-sub-1001' });

    const secondAgent = request.agent(app);
    mockTokenExchange(
      buildIdToken(
        validClaims({
          email: 'student.renamed@example.edu',
          name: 'Student Renamed',
        }),
      ),
    );
    const secondStart = await startOAuth(secondAgent);
    const secondRes = await secondAgent.get(
      `/api/auth/google/callback?code=code-2&state=${encodeURIComponent(secondStart.state)}`,
    );
    expect(secondRes.status).toBe(302);
    expect(secondRes.headers.location).toBe('/');

    const users = await db.getRepository(UserEntity).find();
    expect(users).toHaveLength(1);
    expect(users[0]).toMatchObject({
      id: created.id,
      google_sub: 'google-sub-1001',
      email: 'student.renamed@example.edu',
      name: 'Student Renamed',
      role: 'student',
    });

    expect(expectSuccess(await secondAgent.get('/api/me'))).toEqual({
      role: 'student',
      user_id: created.id,
      student: null,
    });
  });

  it('rejects a replayed state after a successful sign-in', async () => {
    mockTokenExchange(buildIdToken(validClaims()));
    const agent = request.agent(app);
    const { state } = await startOAuth(agent);

    const firstRes = await agent.get(`/api/auth/google/callback?code=code-1&state=${encodeURIComponent(state)}`);
    expect(firstRes.status).toBe(302);
    expect(firstRes.headers.location).toBe('/');

    const replayRes = await agent.get(`/api/auth/google/callback?code=code-2&state=${encodeURIComponent(state)}`);
    expect(replayRes.status).toBe(302);
    expect(replayRes.headers.location).toBe('/login?error=invalid_state');
  });
});

describe('Google OAuth production startup check', () => {
  it.each(['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REDIRECT_URI'] as const)(
    'throws when %s is missing in production',
    (missingKey) => {
      vi.stubEnv('NODE_ENV', 'production');
      vi.stubEnv('SESSION_SECRET', STRONG_SECRET);
      stubGoogleEnv({ [missingKey]: undefined });

      expect(() => createApp(db)).toThrow(new RegExp(missingKey));
    },
  );

  it('starts in production when SESSION_SECRET and all Google OAuth variables are set', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('SESSION_SECRET', STRONG_SECRET);
    stubGoogleEnv();

    expect(() => createApp(db)).not.toThrow();
  });

  it('starts outside production even when Google OAuth variables are unset', () => {
    vi.stubEnv('NODE_ENV', 'development');
    stubGoogleEnv({
      GOOGLE_CLIENT_ID: undefined,
      GOOGLE_CLIENT_SECRET: undefined,
      GOOGLE_REDIRECT_URI: undefined,
    });

    expect(() => createApp(db)).not.toThrow();
  });
});

// Keep last: exhausts the shared Google OAuth rate limiter for this file.
describe('Google OAuth rate limit', () => {
  it('answers 429 in the failure envelope after exceeding the per-minute limit', async () => {
    const statuses: number[] = [];
    let lastRes;

    for (let i = 0; i < 65; i++) {
      lastRes = await request(app).get('/api/auth/google');
      statuses.push(lastRes.status);

      if (lastRes.status === 429) break;
    }

    expect(statuses).toContain(429);
    expectFailure(lastRes!, 429, 'Too many requests, please try again shortly');
  });
});
