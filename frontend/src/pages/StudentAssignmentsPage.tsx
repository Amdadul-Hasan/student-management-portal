import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { StudentAssignment } from 'portal-shared';
import { api } from '../api';
import { AssignmentDueDisplay } from '../AssignmentDueDisplay';

const fmtDateTime = (iso: string) => new Date(iso).toLocaleString('en-US', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export default function StudentAssignmentsPage() {
  const [assignments, setAssignments] = useState<StudentAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getStudentAssignments()
      .then(setAssignments)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="page">
      <h1>My Assignments</h1>
      {loading && <p role="status">Loading...</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {!loading && !error && assignments.length === 0 && <p>No assignments yet.</p>}
      <div className="card">
        <ul className="list">
          {assignments.map((assignment) => {
            let status = 'Not submitted';

            if (assignment.submission) {
              status = Date.parse(assignment.submission.submitted_at) > Date.parse(assignment.due_at)
                ? 'Late'
                : 'Submitted';
            }

            return (
              <li key={assignment.id}>
                <strong>
                  <Link to={`/me/assignments/${assignment.id}`}>
                    {assignment.title}
                  </Link>
                </strong>

                <span className="meta">
                  Due {fmtDateTime(assignment.due_at)}
                </span>

                <AssignmentDueDisplay
                  dueAt={assignment.due_at}
                  hasSubmission={Boolean(assignment.submission)}
                />

                <span className="meta spacer">
                  {assignment.is_team ? 'Team submission coming soon' : status}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}