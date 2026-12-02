import React, { useEffect, useState } from 'react';
import { api } from '../api';

const SECTIONS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export default function StudentsPage() {
  const [section, setSection] = useState(SECTIONS[0]);
  const [students, setStudents] = useState([]);
  const [rollNumber, setRollNumber] = useState('');
  const [name, setName] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [error, setError] = useState('');

  function load() {
    api.getStudents(section).then(setStudents).catch((err) => setError(err.message));
  }

  useEffect(load, [section]);

  async function addOne(e) {
    e.preventDefault();
    setError('');
    try {
      await api.addStudent({ roll_number: rollNumber, name, section });
      setRollNumber('');
      setName('');
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function addBulk(e) {
    e.preventDefault();
    setError('');
    try {
      const list = bulkText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((line) => {
          const [roll_number, ...nameParts] = line.split(',').map((p) => p.trim());
          return { roll_number, name: nameParts.join(', '), section };
        });
      await api.bulkAddStudents(list);
      setBulkText('');
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="page">
      <h1>Students</h1>
      <select value={section} onChange={(e) => setSection(e.target.value)}>
        {SECTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
      </select>

      <h2>Add one</h2>
      <form onSubmit={addOne}>
        <input placeholder="Roll number" value={rollNumber} onChange={(e) => setRollNumber(e.target.value)} />
        <input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
        <button type="submit">Add</button>
      </form>

      <h2>Bulk add (one per line: roll,name)</h2>
      <form onSubmit={addBulk}>
        <textarea rows={6} value={bulkText} onChange={(e) => setBulkText(e.target.value)} placeholder={'21,Jane Doe\n22,John Smith'} />
        <button type="submit">Import</button>
      </form>
      {error && <p className="error">{error}</p>}

      <h2>Roster ({section})</h2>
      <ul>
        {students.map((s) => <li key={s.id}>{s.roll_number} — {s.name}</li>)}
      </ul>
    </div>
  );
}
