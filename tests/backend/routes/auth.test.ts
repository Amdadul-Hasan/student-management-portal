import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import type { Express } from 'express';
import { createDb } from '../../../backend/src/db';
import { createApp } from '../../../backend/src/app';
import { ADMIN, expectFailure, expectSuccess } from '../helpers';

let db: DataSource;
let app: Express;
beforeAll(async () => {
  db = await createDb(':memory:');
  app = createApp(db);
});
afterAll(() => db.destroy());

// The login limiter is 10/min for the whole file, so keep the login attempts below it
// until the final rate limit test.

describe('POST /api/login', () => {
  it('succeeds with correct credentials and sets a session', async () => {
    const agent = request.agent(app);
    const loginRes = await agent.post('/api/login').send(ADMIN);
    expect(expectSuccess(loginRes)).toEqual({ ok: true });
    expect(loginRes.headers['set-cookie']).toBeDefined();

    expect(expectSuccess(await agent.get('/api/me'))).toEqual({ role: 'admin', user_id: null });
  });

  it('fails with a wrong password', async () => {
    const res = await request(app).post('/api/login').send({ username: ADMIN.username, password: 'wrong' });
    expectFailure(res, 401, 'Invalid credentials');
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('fails with a wrong username, with the same message', async () => {
    const res = await request(app).post('/api/login').send({ username: 'nobody', password: ADMIN.password });
    expectFailure(res, 401, 'Invalid credentials');
  });

  it('fails with empty-string username and password', async () => {
    expectFailure(await request(app).post('/api/login').send({ username: '', password: '' }), 401, 'Invalid credentials');
  });

  it('answers 401 (not 400) for missing, non-string or absent bodies', async () => {
    expectFailure(await request(app).post('/api/login').send({ username: ADMIN.username }), 401, 'Invalid credentials');
    expectFailure(await request(app).post('/api/login').send({ username: 1, password: 2 }), 401, 'Invalid credentials');
    expectFailure(await request(app).post('/api/login'), 401, 'Invalid credentials');
  });
});

describe('GET /api/me', () => {
  it('reports a null role without login', async () => {
    expect(expectSuccess(await request(app).get('/api/me'))).toEqual({ role: null, user_id: null });
  });
});

describe('POST /api/logout', () => {
  it('clears the session', async () => {
    const agent = request.agent(app);
    await agent.post('/api/login').send(ADMIN);
    expect(expectSuccess(await agent.post('/api/logout'))).toEqual({ ok: true });
    expect(expectSuccess(await agent.get('/api/me'))).toEqual({ role: null, user_id: null });
    expectFailure(await agent.get('/api/students'), 401, 'Not authenticated');
  });

  it('succeeds even when not logged in', async () => {
    expect(expectSuccess(await request(app).post('/api/logout'))).toEqual({ ok: true });
  });
});

describe('login module credentials', () => {
  // login.ts validates the env at import time (fail-closed), so re-import it with the env removed.
  const loginModule = '../../../backend/src/routes/auth/login';

  async function importWithout(name: 'ADMIN_USERNAME' | 'ADMIN_PASSWORD', value?: string) {
    const saved = process.env[name];
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
    vi.resetModules();
    try {
      return await import(loginModule);
    } finally {
      process.env[name] = saved;
      vi.resetModules();
    }
  }

  it('rejects load when ADMIN_USERNAME is unset or empty', async () => {
    await expect(importWithout('ADMIN_USERNAME')).rejects.toThrow(/ADMIN_USERNAME/);
    await expect(importWithout('ADMIN_USERNAME', '')).rejects.toThrow(/ADMIN_USERNAME/);
  });

  it('rejects load when ADMIN_PASSWORD is unset or empty', async () => {
    await expect(importWithout('ADMIN_PASSWORD')).rejects.toThrow(/ADMIN_PASSWORD/);
    await expect(importWithout('ADMIN_PASSWORD', '')).rejects.toThrow(/ADMIN_PASSWORD/);
  });
});

// Keep last: it exhausts the file's login limiter.
describe('login rate limit', () => {
  it('answers 429 in the failure envelope after 10 attempts a minute', async () => {
    const statuses: number[] = [];
    let last;
    for (let i = 0; i < 12; i++) {
      last = await request(app).post('/api/login').send({ username: ADMIN.username, password: 'wrong' });
      statuses.push(last.status);
    }
    expect(statuses).toContain(429);
    expectFailure(last!, 429, 'Too many requests, please try again shortly');
    // earlier attempts in this file used up part of the budget, and 401s came before the first 429
    expect(statuses[0]).toBe(401);
  });
});
