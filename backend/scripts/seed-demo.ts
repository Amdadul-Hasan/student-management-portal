import dotenv from 'dotenv';
import path from 'path';
import type { Section } from 'portal-shared';
import { createDb } from '../src/db';
import { StudentEntity, EnrollmentEntity, SectionEntity } from '../src/schemas';
import { getActiveSemester } from '../src/util/semester';

dotenv.config({ quiet: true });

// Resolve the DB path the same way backend/src/server.ts does, so seeding
// targets whatever database the app would actually use.
const dbPath = process.env.DB_PATH
  ? path.resolve(__dirname, '..', process.env.DB_PATH)
  : path.join(__dirname, '..', 'data.sqlite');

const demoStudents: { roll_number: string; name: string; section: Section }[] = [
  { roll_number: '1', name: 'Alice Rahman', section: 'A1' },
  { roll_number: '2', name: 'Bilal Hasan', section: 'A1' },
  { roll_number: '3', name: 'Chandni Akter', section: 'A1' },
];

async function main(): Promise<void> {
  const db = await createDb(dbPath);
  const students = db.getRepository(StudentEntity);
  const enrollments = db.getRepository(EnrollmentEntity);
  const sections = db.getRepository(SectionEntity);

  const semester = await getActiveSemester(db);
  if (!semester) {
    console.log('No active semester found — demo students will be created without enrollments.');
  }

  let inserted = 0;

  for (const demo of demoStudents) {
    const existing = await students.findOneBy({ roll_number: demo.roll_number });
    if (existing) continue; // already seeded on a previous run; leave as-is

    const result = await students.insert({ roll_number: demo.roll_number, name: demo.name, section: demo.section });
    const studentId: number = result.identifiers[0].id;
    inserted += 1;

    if (semester) {
      const section = await sections.findOneBy({ semester_id: semester.id, name: demo.section });
      if (section) {
        await enrollments.insert({ student_id: studentId, semester_id: semester.id, section_id: section.id });
      } else {
        console.log(`Section ${demo.section} not found for semester ${semester.id}; ${demo.name} created without an enrollment.`);
      }
    }
  }

  console.log(`Seeded ${inserted} new demo student(s) (of ${demoStudents.length} total) into ${dbPath}`);
  await db.destroy();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
