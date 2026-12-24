import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { ExamSubmissionRow } from 'portal-shared';
import { api } from '../api';

export default function ExamSubmissionsPage() {
  const { id } = useParams();
  const [rows, setRows] = useState<ExamSubmissionRow[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api.getExamSubmissions(Number(id)).then(setRows).catch((err: Error) => setError(err.message));
  }, [id]);

  const query = search.trim().toLowerCase();
  const visible = rows.filter((r) => r.roll_number.toLowerCase().includes(query));

  return (
    <div className="page">
      <h1>Submissions</h1>
      <p><Link to="/exams">Back to exams</Link></p>
      <p><Link to={`/exams/${id}/analysis`}>Item analysis</Link></p>
      {error && <p className="error">{error}</p>}

      <div className="card">
        <div className="history-filter">
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by roll number" aria-label="Search by roll number" />
        </div>
        <ul className="list">
          {visible.map((r) => (
            <li key={r.roll_number}>
              <strong>{r.roll_number}</strong>
              <span className="meta">{r.name}</span>
              <span className="meta spacer">{r.score} marks</span>
            </li>
          ))}
        </ul>
        {!visible.length && !error && <p className="empty">No submissions found.</p>}
      </div>
    </div>
  );
}
