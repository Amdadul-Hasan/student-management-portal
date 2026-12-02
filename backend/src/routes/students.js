const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { SECTIONS } = require('../lib/sections');

module.exports = function studentsRoutes(db) {
  const router = express.Router();

  router.get('/students', requireAuth, (req, res) => {
    const { section } = req.query;
    const rows = section
      ? db.prepare('SELECT * FROM students WHERE section = ? ORDER BY roll_number').all(section)
      : db.prepare('SELECT * FROM students ORDER BY section, roll_number').all();
    res.json(rows);
  });

  router.post('/students', requireAuth, (req, res) => {
    const { roll_number, name, section } = req.body || {};
    if (!roll_number || !name || !SECTIONS.includes(section)) {
      return res.status(400).json({ error: 'roll_number, name, and a valid section are required' });
    }
    try {
      const info = db.prepare('INSERT INTO students (roll_number, name, section) VALUES (?, ?, ?)')
        .run(String(roll_number), name, section);
      res.status(201).json({ id: info.lastInsertRowid, roll_number: String(roll_number), name, section });
    } catch (err) {
      if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
        return res.status(409).json({ error: `Roll number ${roll_number} already exists` });
      }
      throw err;
    }
  });

  router.post('/students/bulk', requireAuth, (req, res) => {
    const { students } = req.body || {};
    if (!Array.isArray(students) || students.length === 0) {
      return res.status(400).json({ error: 'students must be a non-empty array' });
    }
    for (let i = 0; i < students.length; i++) {
      const s = students[i];
      if (!s || !s.roll_number || !s.name || !SECTIONS.includes(s.section)) {
        return res.status(400).json({ error: `Student ${i}: roll_number, name, and a valid section are required` });
      }
    }
    const insert = db.prepare('INSERT OR IGNORE INTO students (roll_number, name, section) VALUES (?, ?, ?)');
    const insertMany = db.transaction((list) => {
      let inserted = 0;
      for (const s of list) {
        const info = insert.run(String(s.roll_number), s.name, s.section);
        if (info.changes > 0) inserted++;
      }
      return inserted;
    });
    const inserted = insertMany(students);
    res.status(201).json({ inserted, skipped: students.length - inserted });
  });

  return router;
};
