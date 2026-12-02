require('dotenv').config();
const path = require('path');
const { createDb } = require('../src/db');

// Resolve the DB path the same way backend/src/server.js does, so seeding
// targets whatever database the app would actually use.
const dbPath = process.env.DB_PATH
  ? path.resolve(__dirname, '..', process.env.DB_PATH)
  : path.join(__dirname, '..', 'data.sqlite');
const db = createDb(dbPath);

const demoStudents = [
  { roll_number: '1', name: 'Alice Rahman', section: 'A1' },
  { roll_number: '2', name: 'Bilal Hasan', section: 'A1' },
  { roll_number: '3', name: 'Chandni Akter', section: 'A1' },
];

const insert = db.prepare('INSERT OR IGNORE INTO students (roll_number, name, section) VALUES (?, ?, ?)');
for (const s of demoStudents) insert.run(s.roll_number, s.name, s.section);

console.log(`Seeded ${demoStudents.length} demo students into ${dbPath}`);
db.close();
