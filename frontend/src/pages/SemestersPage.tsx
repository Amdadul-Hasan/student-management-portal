import React, { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Semester, Term } from 'portal-shared';
import { api } from '../api';
import Select from '../components/Select';

const TERM_OPTIONS: { value: Term; label: string }[] = [
  { value: 'Fall', label: 'Fall' },
  { value: 'Spring', label: 'Spring' },
];

export default function SemestersPage() {
  // null means the list is unavailable. An empty array means there are no semesters.
  const [semesters, setSemesters] = useState<Semester[] | null>(null);
  const [term, setTerm] = useState<Term>('Fall');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toArchive, setToArchive] = useState<Semester | null>(null);
  const archiveRef = useRef<HTMLDialogElement>(null);

  async function loadSemesters(afterSave = false) {
    setError('');
    try {
      setSemesters(await api.getSemesters());
    } catch (err) {
      // Old rows may show the wrong active semester after a successful change.
      setSemesters(null);
      const message = (err as Error).message;
      setError(afterSave ? `Change saved, but the list could not be refreshed. ${message}` : message);
    }
  }

  useEffect(() => {
    loadSemesters();
  }, []);

  // Reload after each change because activating one semester also changes another row.
  async function save(change: () => Promise<unknown>) {
    setSaving(true);
    setError('');
    try {
      await change();
      await loadSemesters(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  function createSemester(event: FormEvent) {
    event.preventDefault();
    save(() => api.createSemester(term, Number(year)));
  }

  function openArchiveDialog(semester: Semester) {
    setError('');
    setToArchive(semester);
    archiveRef.current?.showModal();
  }

  function confirmArchive() {
    if (!toArchive) return;
    archiveRef.current?.close();
    save(() => api.archiveSemester(toArchive.id));
  }

  return (
    <div className="page semesters">
      <h1>Semesters</h1>
      <form className="session-form" onSubmit={createSemester}>
        <div className="field">
          <span className="field-label">Term</span>
          <Select value={term} onChange={setTerm} options={TERM_OPTIONS} label="Term" />
        </div>
        <label className="field">
          <span className="field-label">Year</span>
          <input type="number" min="2000" max="2100" required value={year} onChange={(e) => setYear(e.target.value)} />
        </label>
        <button type="submit" disabled={semesters === null || saving}>Create semester</button>
      </form>

      {error && <p className="error" role="alert">{error}</p>}
      <div className="card">
        {semesters === null && !error && <p role="status">Loading semesters...</p>}
        {semesters === null && error && <button onClick={() => loadSemesters()}>Retry loading semesters</button>}
        {semesters?.length === 0 && <p className="empty">No semesters yet</p>}
        {semesters && semesters.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Term</th><th>Year</th><th>Status</th><th aria-label="Actions"></th></tr>
              </thead>
              <tbody>
                {semesters.map((semester) => (
                  <tr key={semester.id}>
                    <td>{semester.term}</td>
                    <td>{semester.year}</td>
                    <td>
                      {semester.is_active && <span className="chip chip-green">Active</span>}
                      {semester.is_archived && <span className="chip">Archived</span>}
                    </td>
                    <td className="actions">
                      <button
                        className="btn-ghost"
                        disabled={saving || semester.is_active || semester.is_archived}
                        onClick={() => save(() => api.activateSemester(semester.id))}
                      >
                        Activate
                      </button>
                      <button
                        className="btn-ghost"
                        disabled={saving || semester.is_archived}
                        onClick={() => openArchiveDialog(semester)}
                      >
                        Archive
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <dialog ref={archiveRef} className="modal" aria-labelledby="archive-title">
        <h2 id="archive-title">Archive semester</h2>
        <p>Archive {toArchive?.term} {toArchive?.year}? You can still view it, but you cannot activate it again.</p>
        <div className="modal-actions">
          <button type="button" className="btn-ghost" onClick={() => archiveRef.current?.close()}>Cancel</button>
          <button type="button" onClick={confirmArchive}>Archive</button>
        </div>
      </dialog>
    </div>
  );
}
