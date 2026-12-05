import dotenv from 'dotenv';
import path from 'path';
import { createDb } from '../src/db';

dotenv.config({ quiet: true });

// Resolve the DB path the same way backend/src/server.ts does, so seeding
// targets whatever database the app would actually use.
const dbPath = process.env.DB_PATH
  ? path.resolve(__dirname, '..', process.env.DB_PATH)
  : path.join(__dirname, '..', 'data.sqlite');

const demoStudents = [
  { roll_number: '1', name: 'Alice Rahman', section: 'A1' },
  { roll_number: '2', name: 'Bilal Hasan', section: 'A1' },
  { roll_number: '3', name: 'Chandni Akter', section: 'A1' },
];

async function main(): Promise<void> {
  const db = await createDb(dbPath);
  await db('students').insert(demoStudents).onConflict('roll_number').ignore();
  console.log(`Seeded ${demoStudents.length} demo students into ${dbPath}`);
  await db.destroy();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
