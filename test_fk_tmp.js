const Database = require("better-sqlite3");
const db = new Database(":memory:");
db.pragma("foreign_keys = ON");
db.exec("CREATE TABLE semesters (id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, term TEXT NOT NULL, year INTEGER NOT NULL)");
db.exec("CREATE TABLE exams (id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, title TEXT NOT NULL, semester_id INTEGER REFERENCES semesters(id))");
db.exec("DROP TABLE semesters");
try {
  db.exec("INSERT INTO exams (title, semester_id) VALUES ('t', NULL)");
  console.log("NULL insert OK after dropping semesters");
} catch (e) { console.log("NULL insert FAILED:", e.message); }
db.close();
