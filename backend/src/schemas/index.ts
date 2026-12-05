import type { Knex } from 'knex';
import { createStudentsTable } from './students';
import { createSessionsTable } from './sessions';
import { createAttendanceTable } from './attendance';
import { createExamsTable } from './exams';
import { createExamSubmissionsTable } from './exam_submissions';

// Idempotent: creates missing tables in foreign key order.
export async function createSchema(db: Knex): Promise<void> {
  await createStudentsTable(db);
  await createSessionsTable(db);
  await createAttendanceTable(db);
  await createExamsTable(db);
  await createExamSubmissionsTable(db);
}
