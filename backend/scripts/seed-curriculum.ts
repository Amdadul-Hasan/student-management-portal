import dotenv from 'dotenv';
import path from 'path';
import { createDb } from '../src/db';
import { getActiveSemester } from '../src/util/semester';
import { seedCurriculum } from '../src/util/seed-curriculum';

dotenv.config({ quiet: true });

// Resolve the DB path the same way backend/src/server.ts does, so seeding
// targets whatever database the app would actually use.
const dbPath = process.env.DB_PATH
  ? path.resolve(__dirname, '..', process.env.DB_PATH)
  : path.join(__dirname, '..', 'data.sqlite');

async function main(): Promise<void> {
  const db = await createDb(dbPath);
  try {
    const activeSemester = await getActiveSemester(db);
    if (!activeSemester) {
      console.error('No active semester found. Set an active semester before seeding the curriculum.');
      process.exitCode = 1;
      return;
    }

    const inserted = await seedCurriculum(db, activeSemester.id);
    console.log(
      `Seeded ${inserted} lab(s) for ${activeSemester.term} ${activeSemester.year} into ${dbPath}`,
    );
  } finally {
    await db.destroy();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
