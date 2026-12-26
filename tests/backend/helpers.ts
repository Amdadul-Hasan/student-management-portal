import { afterAll, beforeAll, beforeEach, expect } from 'vitest';
import request from 'supertest';
import { strFromU8, unzipSync } from 'fflate';
import type { Response } from 'supertest';
import type { Express } from 'express';
import type { DataSource, EntityTarget, QueryDeepPartialEntity } from 'typeorm';
import type { Section } from 'portal-shared';
import { createDb } from '../../backend/src/db';
import { createApp } from '../../backend/src/app';
import {
  AssignmentEntity,
  AttendanceEntity,
  CheckpointCommentEntity,
  CheckpointEntity,
  CheckpointMarkEntity,
  ExamEntity,
  ExamSubmissionEntity,
  AssignmentSubmissionEntity,
  LabEntity,
  MaterialEntity,
  SessionEntity,
  SemesterEntity,
  RubricItemEntity,
  SectionEntity,
  StudentEntity,
  UserEntity,
  EnrollmentEntity,
} from '../../backend/src/schemas';

export const ADMIN = { username: 'prof', password: 'secret123' };

export interface TestApp {
  db: DataSource;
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
    for (const entity of [
      AssignmentEntity,
      CheckpointMarkEntity,
      CheckpointCommentEntity,
      RubricItemEntity,
      CheckpointEntity,
      AssignmentSubmissionEntity,
      ExamSubmissionEntity,
      AttendanceEntity,
      ExamEntity,
      MaterialEntity,
      LabEntity,
      SessionEntity,
      UserEntity,
      EnrollmentEntity,
      StudentEntity,
    ]) {
      await ctx.db.getRepository(entity).clear();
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

// Inserts one row and returns its id.
export async function insertRow<T extends object>(
  db: DataSource,
  entity: EntityTarget<T>,
  values: QueryDeepPartialEntity<T>,
): Promise<number> {
  const result = await db.getRepository(entity).insert(values);

  return result.identifiers[0].id;
}

// Creates the student AND enrolls them in the active semester's section of that name,
export async function insertStudent(
  db: DataSource,
  roll_number: string,
  section: Section = 'A1',
  name = `Student ${roll_number}`,
): Promise<number> {
  const studentId = await insertRow(db, StudentEntity, { roll_number, name, section });
  const semesterId = await activeSemesterId(db);
  const sectionRow = await db.getRepository(SectionEntity).findOneBy({ semester_id: semesterId, name: section });

  if (sectionRow) {
    await insertRow(db, EnrollmentEntity, { student_id: studentId, semester_id: semesterId, section_id: sectionRow.id });
  }

  return studentId;
}

// Id of the active semester. Tests that insert ExamEntity rows directly must pass
// a semester_id, otherwise the list route filters them out.
export async function activeSemesterId(db: DataSource): Promise<number> {
  const semester = await db.getRepository(SemesterEntity).findOneBy({ is_active: true });
  if (!semester) throw new Error('No active semester in test database');
  return semester.id;
}

// Reads an xlsx buffer back into rows of strings and numbers.
export function readXlsx(buffer: Buffer): (string | number)[][] {
  const files = unzipSync(new Uint8Array(buffer));
  const text = (name: string) => strFromU8(files[name]);
  const shared = [...text('xl/sharedStrings.xml').matchAll(/<si><t[^>]*>([^<]*)<\/t><\/si>/g)].map((m) => m[1]);

  return [...text('xl/worksheets/sheet1.xml').matchAll(/<row[^>]*>(.*?)<\/row>/g)].map((row) =>
    [...row[1].matchAll(/<c([^>]*?)(?:\/>|>(?:<v>([^<]*)<\/v>)?<\/c>)/g)].map((c) =>
      c[1].includes('t="s"') ? shared[Number(c[2])] : c[2] === undefined ? '' : Number(c[2])));
}

export const binary = (r: request.Response, done: (err: Error | null, body: Buffer) => void) => {
  const chunks: Buffer[] = [];
  r.on('data', (c: Buffer) => chunks.push(c));
  r.on('end', () => done(null, Buffer.concat(chunks)));
};
