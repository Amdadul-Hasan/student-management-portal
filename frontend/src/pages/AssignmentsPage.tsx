import React, { useEffect, useRef, useState, type FormEvent } from 'react';
import Markdown from 'react-markdown';
import type { Assignment, AssignmentUpdateInput } from 'portal-shared';
import { api } from '../api';
import { fmtDateTime } from './ExamsPage';

type ApiError = Error & { status?: number };

const toIso = (local: string) => (local ? new Date(local).toISOString() : '');
const toLocal = (iso: string) => {
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

export default function AssignmentsPage() {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleteMessage, setDeleteMessage] = useState('');
  const [editing, setEditing] = useState<Assignment | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueAt, setDueAt] = useState('');
  const [maxMarks, setMaxMarks] = useState('10');
  const [isTeam, setIsTeam] = useState(false);
  const [toDelete, setToDelete] = useState<Assignment | null>(null);
  const formRef = useRef<HTMLDialogElement>(null);
  const deleteRef = useRef<HTMLDialogElement>(null);

  function load() {
    setLoading(true);
    setError('');
    api.getAssignments()
      .then(setAssignments)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  function openForm(assignment?: Assignment) {
    setFormError('');
    setEditing(assignment ?? null);
    setTitle(assignment?.title ?? '');
    setDescription(assignment?.description ?? '');
    setDueAt(assignment ? toLocal(assignment.due_at) : '');
    setMaxMarks(assignment ? String(assignment.max_marks) : '10');
    setIsTeam(assignment?.is_team ?? false);
    formRef.current?.showModal();
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (busy) return;

    setFormError('');
    setBusy(true);
    const input: AssignmentUpdateInput = {
      title,
      description,
      due_at: editing && dueAt === toLocal(editing.due_at) ? editing.due_at : toIso(dueAt),
      max_marks: Number(maxMarks),
      is_team: isTeam,
      submission_type: editing?.submission_type ?? 'link',
    };

    try {
      if (editing) await api.updateAssignment(editing.id, input);
      else await api.createAssignment(input);
      formRef.current?.close();
      setEditing(null);
      load();
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(assignment: Assignment) {
    if (busy) return;

    setError('');
    setBusy(true);
    try {
      await api.deleteAssignment(assignment.id);
      load();
    } catch (err) {
      if ((err as ApiError).status === 409) {
        setToDelete(assignment);
        setDeleteMessage((err as Error).message);
        setDeleteError('');
        deleteRef.current?.showModal();
      } else {
        setError((err as Error).message);
      }
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!toDelete || busy) return;

    setDeleteError('');
    setBusy(true);
    try {
      await api.deleteAssignment(toDelete.id, true);
      deleteRef.current?.close();
      setToDelete(null);
      load();
    } catch (err) {
      setDeleteError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <h1>Assignments</h1>
      <div className="toolbar">
        <button type="button" onClick={() => openForm()} disabled={busy}>Add assignment</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}

      <dialog ref={formRef} className="modal assignment-modal" aria-labelledby="assignment-form-title" onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
        <form onSubmit={save}>
          <h2 id="assignment-form-title">{editing ? 'Edit assignment' : 'Create assignment'}</h2>
          <div className="assignment-fields">
            <label className="field assignment-title">
              <span className="field-label">Title</span>
              <input name="title" autoComplete="off" disabled={busy} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" required />
            </label>
            <label className="field">
              <span className="field-label">Due date</span>
              <input name="due_at" disabled={busy} type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} required />
            </label>
            <label className="field">
              <span className="field-label">Max marks</span>
              <input name="max_marks" disabled={busy} type="number" inputMode="numeric" min={1} step={1} value={maxMarks} onChange={(e) => setMaxMarks(e.target.value)} required />
            </label>
            <label className="assignment-check">
              <input name="is_team" disabled={busy} type="checkbox" checked={isTeam} onChange={(e) => setIsTeam(e.target.checked)} />
              Team assignment
            </label>
          </div>
          <div className="assignment-markdown">
            <label>
              <span className="field-label">Description (markdown)</span>
              <textarea name="description" autoComplete="off" disabled={busy} rows={10} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description in markdown" />
            </label>
            <div>
              <span className="field-label">Preview</span>
              <div className="markdown-preview" role="region" aria-label="Markdown preview">
                <Markdown>{description}</Markdown>
              </div>
            </div>
          </div>
          <p className="meta">Submission: {editing?.submission_type === 'file' ? 'File' : 'Link'}</p>
          {formError && <p className="error" role="alert">{formError}</p>}
          <div className="modal-actions">
            <button type="button" className="btn-ghost" disabled={busy} onClick={() => formRef.current?.close()}>Cancel</button>
            <button type="submit" disabled={busy}>{editing ? 'Save' : 'Create'}</button>
          </div>
        </form>
      </dialog>

      <dialog ref={deleteRef} className="modal" aria-labelledby="delete-assignment-title" aria-describedby="delete-assignment-message" onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
        <h2 id="delete-assignment-title">Delete assignment</h2>
        <p id="delete-assignment-message">{deleteMessage}</p>
        {deleteError && <p className="error" role="alert">{deleteError}</p>}
        <div className="modal-actions">
          <button type="button" className="btn-ghost" disabled={busy} onClick={() => deleteRef.current?.close()}>Cancel</button>
          <button type="button" disabled={busy} onClick={confirmDelete}>Delete anyway</button>
        </div>
      </dialog>

      <div className="card">
        <h2>All assignments</h2>
        {loading && <p role="status">Loading…</p>}
        {!loading && !assignments.length && <p className="empty">No assignments yet.</p>}
        {!loading && assignments.length > 0 && (
          <ul className="list">
            {assignments.map((assignment) => (
              <li key={assignment.id}>
                <strong className="assignment-name">{assignment.title}</strong>
                <span className="meta">Due {fmtDateTime(assignment.due_at)}</span>
                <span className="meta">{assignment.is_team ? 'Team' : 'Individual'}</span>
                <span className="meta">{assignment.max_marks} marks</span>
                <button type="button" className="btn-ghost spacer" disabled={busy} onClick={() => openForm(assignment)}>Edit</button>
                <button type="button" className="btn-ghost" disabled={busy} onClick={() => remove(assignment)}>Delete</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
