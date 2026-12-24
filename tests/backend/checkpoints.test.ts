import { afterEach, beforeEach, expect, it } from 'vitest';
import type { DataSource } from 'typeorm';
import { createDb } from '../../backend/src/db';
import {
  CheckpointCommentEntity,
  CheckpointEntity,
  CheckpointMarkEntity,
  RubricItemEntity,
  SemesterEntity,
  StudentEntity,
} from '../../backend/src/schemas';

let db: DataSource;

beforeEach(async () => {
  db = await createDb(':memory:');
});

afterEach(async () => {
  await db.destroy();
});

async function seedCheckpoint() {
  const semester = await db.getRepository(SemesterEntity).findOneByOrFail({ is_active: true });
  const student = await db
    .getRepository(StudentEntity)
    .save({ roll_number: '0101', name: 'Test Student', section: 'A1' });
  const checkpoint = await db
    .getRepository(CheckpointEntity)
    .save({ semester_id: semester.id, name: 'Checkpoint 1', position: 1 });
  const item = await db
    .getRepository(RubricItemEntity)
    .save({ checkpoint_id: checkpoint.id, name: 'Feature Completion', max_marks: 5, position: 1 });

  await db
    .getRepository(CheckpointMarkEntity)
    .save({ rubric_item_id: item.id, student_id: student.id, marks: 4.5 });
  await db
    .getRepository(CheckpointCommentEntity)
    .save({ checkpoint_id: checkpoint.id, student_id: student.id, comment: 'Good work' });

  return { checkpoint, student };
}

it('deleting a checkpoint removes its rubric items, marks and comments', async () => {
  const { checkpoint } = await seedCheckpoint();

  await db.getRepository(CheckpointEntity).delete(checkpoint.id);

  expect(await db.getRepository(RubricItemEntity).count()).toBe(0);
  expect(await db.getRepository(CheckpointMarkEntity).count()).toBe(0);
  expect(await db.getRepository(CheckpointCommentEntity).count()).toBe(0);
});

it('deleting a student removes their marks and comments', async () => {
  const { student } = await seedCheckpoint();

  await db.getRepository(StudentEntity).delete(student.id);

  expect(await db.getRepository(CheckpointMarkEntity).count()).toBe(0);
  expect(await db.getRepository(CheckpointCommentEntity).count()).toBe(0);
  expect(await db.getRepository(RubricItemEntity).count()).toBe(1);
  expect(await db.getRepository(CheckpointEntity).count()).toBe(1);
});
