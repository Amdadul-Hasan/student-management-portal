import React, { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import type { StudentAssignment } from 'portal-shared';
import { api } from '../api';

const fmtDateTime = (iso: string) => new Date(iso).toLocaleString('en-US', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export default function StudentAssignmentDetailPage() {
  const { id } = useParams();
  const [assignment, setAssignment] = useState<StudentAssignment | null>(null);
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!id) return;

    api.getStudentAssignment(Number(id))
      .then((item) => {
        setAssignment(item);
        setUrl(item.submission?.url ?? '');
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  async function submit(event: FormEvent) {
    event.preventDefault();

    if (!assignment || busy) return;

    setError('');
    setSuccess('');

    if (!/^https:\/\//i.test(url) || url.length > 2048) {
      setError('url must be a valid https URL');
      return;
    }

    setBusy(true);

    try {
      const submission = await api.submitAssignmentLink(assignment.id, url);
      setAssignment({ ...assignment, submission });
      setSuccess('Submission saved.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className="page"><p role="status">Loading...</p></div>;
  if (!assignment) return <div className="page"><p className="error" role="alert">{error || 'Assignment not found'}</p></div>;

  const safeLink = assignment.submission?.url?.startsWith('https://')
    ? assignment.submission.url
    : null;

  return (
    <div className="page">
      <p><Link to="/me/assignments">Back to assignments</Link></p>
      <h1>{assignment.title}</h1>
      <p>Due {fmtDateTime(assignment.due_at)}</p>
      <div className="card">
        <ReactMarkdown>{assignment.description}</ReactMarkdown>
      </div>
      <div className="card">
        <h2>Submission policy</h2>
        <p>
          Late penalty: {assignment.late_penalty_percent_per_day}% per day
          {assignment.hard_cutoff_at ? `, closes ${fmtDateTime(assignment.hard_cutoff_at)}` : ', no hard cutoff'}
        </p>
        {assignment.is_team || assignment.submission_type === 'file' ? (
          <p>Team submission coming soon</p>
        ) : (
          <form onSubmit={submit} noValidate>
            <label>
              Submission URL
              <input
                type="url"
                aria-label="Submission URL"
                value={url}
                maxLength={2048}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://..."
              />
            </label>
            {error && <p className="error" role="alert">{error}</p>}
            {success && <p role="status">{success}</p>}
            <button type="submit" disabled={busy}>{busy ? 'Submitting...' : 'Submit link'}</button>
          </form>
        )}
        {safeLink && (
          <p>
            Current link:{' '}
            <a href={safeLink} target="_blank" rel="noopener noreferrer">{safeLink}</a>
          </p>
        )}
      </div>
    </div>
  );
}
