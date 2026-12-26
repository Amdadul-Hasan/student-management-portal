import { expect, it } from 'vitest';
import { AddUsers1797849559210 } from '../../backend/src/migrations/1797849559210-AddUsers';
import { StudentEntity, UserEntity } from '../../backend/src/schemas';
import { expectSuccess, insertRow, insertStudent, useTestApp } from './helpers';

const ctx = useTestApp();
const firstUser = { google_sub: 'sub-1', email: 'one@example.com', name: 'User One' };
const secondUser = { google_sub: 'sub-2', email: 'two@example.com', name: 'User Two' };

it('defaults to an unlinked student account with a creation time', async () => {
  const id = await insertRow(ctx.db, UserEntity, firstUser);
  const user = await ctx.db.getRepository(UserEntity).findOneByOrFail({ id });

  expect(user.role).toBe('student');
  expect(user.student_id).toBeNull();
  expect(user.created_at).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
});

it('allows two users with no student link', async () => {
  await insertRow(ctx.db, UserEntity, { ...firstUser, student_id: null });
  await insertRow(ctx.db, UserEntity, { ...secondUser, student_id: null });

  expect(await ctx.db.getRepository(UserEntity).count()).toBe(2);
});

it('rejects two users linked to the same student', async () => {
  const studentId = await insertStudent(ctx.db, '1');
  await insertRow(ctx.db, UserEntity, { ...firstUser, student_id: studentId });

  await expect(
    insertRow(ctx.db, UserEntity, { ...secondUser, student_id: studentId }),
  ).rejects.toMatchObject({ code: 'SQLITE_CONSTRAINT_UNIQUE' });
});

it('rejects a duplicate Google account ID even with a different email', async () => {
  await insertRow(ctx.db, UserEntity, firstUser);
  await expect(
    insertRow(ctx.db, UserEntity, { ...secondUser, google_sub: firstUser.google_sub }),
  ).rejects.toMatchObject({ code: 'SQLITE_CONSTRAINT_UNIQUE' });
});

it('rejects a duplicate email even with a different Google account ID', async () => {
  await insertRow(ctx.db, UserEntity, firstUser);
  await expect(
    insertRow(ctx.db, UserEntity, { ...secondUser, email: firstUser.email }),
  ).rejects.toMatchObject({ code: 'SQLITE_CONSTRAINT_UNIQUE' });
});

it('rejects a link to a student who does not exist', async () => {
  await expect(
    insertRow(ctx.db, UserEntity, { ...firstUser, student_id: 999 }),
  ).rejects.toMatchObject({ code: 'SQLITE_CONSTRAINT_FOREIGNKEY' });
});

it('deleting a student only unenrolls them; the user link is untouched', async () => {
  const studentId = await insertStudent(ctx.db, '1');
  const id = await insertRow(ctx.db, UserEntity, { ...firstUser, student_id: studentId });

  const res = await ctx.admin.delete(`/api/students/${studentId}`);
  expect(expectSuccess(res)).toEqual({ deleted: true });
  // the student row itself is never removed anymore — only the enrollment is
  expect(await ctx.db.getRepository(StudentEntity).count()).toBe(1);

  const user = await ctx.db.getRepository(UserEntity).findOneByOrFail({ id });
  expect(user.student_id).toBe(studentId);
});

it('reverts and reapplies the users migration without losing students', async () => {
  const id = await insertStudent(ctx.db, '1');
  const migration = new AddUsers1797849559210();
  const runner = ctx.db.createQueryRunner();
  try {
    await migration.down(runner);
    expect(await runner.hasTable('users')).toBe(false);

    await migration.up(runner);
    expect(await runner.hasTable('users')).toBe(true);
    expect(await ctx.db.getRepository(StudentEntity).findOneBy({ id })).toMatchObject({ roll_number: '1' });
  } finally {
    await runner.release();
  }
});
