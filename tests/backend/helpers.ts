import { afterAll, beforeAll, beforeEach, expect } from 'vitest';
import request from 'supertest';
import type { Response } from 'supertest';
import type { Express } from 'express';
import type { Knex } from 'knex';
import { createDb } from '../../backend/src/db';
import { createApp } from '../../backend/src/app';

export const ADMIN = { username: 'prof', password: 'secret123' };

export interface TestApp {
  db: Knex;
  app: Express;
  // logged in once per test file (the login limiter is 10/min)
  admin: ReturnType<typeof request.agent>;
}

// One in-memory db + app + logged-in admin agent per test file; tables are emptied before each test.
export function useTestApp(): TestApp {
  const ctx = {} as TestApp;

  beforeAll(async () => {
    ctx.db = await createDb(':memory:');
    ctx.app = createApp(ctx.db);
    ctx.admin = request.agent(ctx.app);
    const res = await ctx.admin.post('/api/login').send(ADMIN);
    expect(res.status).toBe(200);
  });

  beforeEach(async () => {
    for (const table of ['exam_submissions', 'attendance', 'exams', 'sessions', 'students']) {
      await ctx.db(table).del();
    }
  });

  afterAll(async () => {
    await ctx.db.destroy();
  });

  return ctx;
}

// Asserts the success envelope and returns data.
export function expectSuccess(res: Response, status = 200) {
  expect(res.status).toBe(status);
  expect(res.body.success).toBe(true);
  expect(res.body.error).toBeNull();
  return res.body.data;
}

// Asserts the failure envelope. Pass an error string (exact) or regex only where the message is stable.
export function expectFailure(res: Response, status: number, error?: string | RegExp) {
  expect(res.status).toBe(status);
  expect(res.body.success).toBe(false);
  expect(res.body.data).toBeNull();
  expect(typeof res.body.error).toBe('string');
  if (typeof error === 'string') expect(res.body.error).toBe(error);
  if (error instanceof RegExp) expect(res.body.error).toMatch(error);
}

export async function insertStudent(db: Knex, roll_number: string, section = 'A1', name = `Student ${roll_number}`) {
  const [id] = await db('students').insert({ roll_number, name, section });
  return id as number;
}
