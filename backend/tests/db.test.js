const test = require('node:test');
const assert = require('node:assert/strict');
const { createDb } = require('../src/db');

test('creates all expected tables', () => {
  const db = createDb(':memory:');
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r => r.name);
  for (const t of ['students', 'sessions', 'attendance', 'exams', 'exam_submissions']) {
    assert.ok(tables.includes(t), `missing table ${t}`);
  }
  db.close();
});
