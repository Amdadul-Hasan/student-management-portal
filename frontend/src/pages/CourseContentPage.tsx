import React, { useEffect, useRef, useState, type FormEvent } from 'react';
import type { LabWithMaterials, Material } from 'portal-shared';
import { api } from '../api';

interface MaterialsSectionProps {
  labId: number | null;
  heading: string;
  materials: Material[];
  onReload: () => Promise<void>;
  onRequestDelete: (material: Material) => void;
}

function MaterialsSection({ labId, heading, materials, onReload, onRequestDelete }: MaterialsSectionProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [category, setCategory] = useState('');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function resetForm() {
    setEditingId(null);
    setCategory('');
    setTitle('');
    setUrl('');
  }

  function startEdit(m: Material) {
    setError('');
    setEditingId(m.id);
    setCategory(m.category);
    setTitle(m.title);
    setUrl(m.url);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      if (editingId !== null) await api.updateMaterial(editingId, { category, title, url });
      else await api.createMaterial({ lab_id: labId, category, title, url });
      resetForm();
      await onReload();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function move(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (busy || target < 0 || target >= materials.length) return;
    const ids = materials.map((m) => m.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    setError('');
    setBusy(true);
    try {
      await api.reorderMaterials({ lab_id: labId, material_ids: ids });
      await onReload();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="content-materials">
      <h3>{heading}</h3>
      {materials.length === 0 ? (
        <p className="empty">No materials yet.</p>
      ) : (
        <ul className="list">
          {materials.map((m, i) => (
            <li key={m.id}>
              <span className="chip">{m.category}</span>
              <a className="content-material-link" href={m.url} target="_blank" rel="noopener noreferrer">
                {m.title}
              </a>
              <div className="content-material-actions">
                <button type="button" className="btn-ghost" disabled={busy || i === 0} onClick={() => move(i, -1)}>Move up</button>
                <button type="button" className="btn-ghost" disabled={busy || i === materials.length - 1} onClick={() => move(i, 1)}>Move down</button>
                <button type="button" className="btn-ghost" disabled={busy} onClick={() => startEdit(m)}>Edit</button>
                <button type="button" className="btn-ghost" disabled={busy} onClick={() => onRequestDelete(m)}>Remove</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <form className="content-material-form" onSubmit={handleSubmit} noValidate>
        <label className="content-field">
          <span className="content-field-label">Category</span>
          <input placeholder="e.g. Slides" value={category} onChange={(e) => setCategory(e.target.value)} disabled={busy} />
        </label>
        <label className="content-field">
          <span className="content-field-label">Material title</span>
          <input placeholder="e.g. Lab 1 Slides" value={title} onChange={(e) => setTitle(e.target.value)} disabled={busy} />
        </label>
        <label className="content-field">
          <span className="content-field-label">HTTPS URL</span>
          <input type="url" placeholder="https://..." value={url} onChange={(e) => setUrl(e.target.value)} disabled={busy} />
        </label>
        <div className="exam-editor-actions">
          <button type="submit" disabled={busy}>{editingId !== null ? 'Save material' : 'Add material'}</button>
          {editingId !== null && <button type="button" className="btn-ghost" disabled={busy} onClick={resetForm}>Cancel</button>}
        </div>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}

function LabEditorCard({ lab, onReload, onRequestDelete }: {
  lab: LabWithMaterials;
  onReload: () => Promise<void>;
  onRequestDelete: (material: Material) => void;
}) {
  const [title, setTitle] = useState(lab.title);
  const [weekText, setWeekText] = useState(lab.week === null ? '' : String(lab.week));
  const [topics, setTopics] = useState(lab.topics);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setTitle(lab.title);
    setWeekText(lab.week === null ? '' : String(lab.week));
    setTopics(lab.topics);
  }, [lab.id, lab.title, lab.week, lab.topics]);

  async function saveLab(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError('');
    setNotice('');
    const trimmed = weekText.trim();
    const week = trimmed === '' ? null : Number(trimmed);
    if (week !== null && (!Number.isInteger(week) || week < 1 || week > 52)) {
      setError('Week must be an integer between 1 and 52, or left blank.');
      return;
    }
    setBusy(true);
    try {
      await api.updateLab(lab.id, { title, week, topics });
      setNotice('Saved.');
      await onReload();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card" aria-label={`Lab ${lab.number}`}>
      <div className="content-lab-header">
        <h2>Lab {lab.number}: {lab.title}</h2>
        <span className="meta">{lab.phase}</span>
      </div>
      <form onSubmit={saveLab} noValidate>
        <div className="content-lab-grid">
          <label className="content-field">
            <span className="content-field-label">Title</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} disabled={busy} />
          </label>
          <label className="content-field">
            <span className="content-field-label">Week</span>
            <input type="number" min={1} max={52} placeholder="1-52" value={weekText} onChange={(e) => setWeekText(e.target.value)} disabled={busy} />
          </label>
        </div>
        <label className="content-field">
          <span className="content-field-label">Topics (markdown)</span>
          <textarea rows={4} value={topics} onChange={(e) => setTopics(e.target.value)} disabled={busy} />
        </label>
        <div className="exam-editor-actions">
          <button type="submit" disabled={busy}>Save lab</button>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        {notice && <p className="success" role="status">{notice}</p>}
      </form>
      <MaterialsSection labId={lab.id} heading="Materials" materials={lab.materials} onReload={onReload} onRequestDelete={onRequestDelete} />
    </section>
  );
}

export default function CourseContentPage() {
  const [labs, setLabs] = useState<LabWithMaterials[]>([]);
  const [generalMaterials, setGeneralMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toDelete, setToDelete] = useState<Material | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const deleteRef = useRef<HTMLDialogElement>(null);

  async function load() {
    setError('');
    try {
      const [labRows, materialRows] = await Promise.all([api.getLabs(), api.getMaterials()]);
      setLabs(labRows);
      setGeneralMaterials(materialRows);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  function openDeleteDialog(material: Material) {
    setDeleteError('');
    setToDelete(material);
    deleteRef.current?.showModal();
  }

  async function confirmDelete() {
    if (!toDelete || deleting) return;
    setDeleteError('');
    setDeleting(true);
    try {
      await api.deleteMaterial(toDelete.id);
      deleteRef.current?.close();
      setToDelete(null);
      await load();
    } catch (err) {
      setDeleteError((err as Error).message);
    } finally {
      setDeleting(false);
    }
  }

  if (loading) return <div className="page"><h1>Course content</h1><p>Loading...</p></div>;

  return (
    <div className="page">
      <h1>Course content</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {labs.length === 0 ? (
        <div className="card"><p className="empty">No labs yet. Run the seed script from CONT-02</p></div>
      ) : (
        labs.map((lab) => <LabEditorCard key={lab.id} lab={lab} onReload={load} onRequestDelete={openDeleteDialog} />)
      )}
      <section className="card" aria-label="General resource library">
        <h2>General resource library</h2>
        <MaterialsSection labId={null} heading="Library materials" materials={generalMaterials} onReload={load} onRequestDelete={openDeleteDialog} />
      </section>
      <dialog ref={deleteRef} className="modal" onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
        <h2>Remove material</h2>
        <p>Remove {toDelete?.title}? This cannot be undone.</p>
        {deleteError && <p className="error" role="alert">{deleteError}</p>}
        <div className="modal-actions">
          <button type="button" className="btn-ghost" disabled={deleting} onClick={() => deleteRef.current?.close()}>Cancel</button>
          <button type="button" disabled={deleting} onClick={confirmDelete}>Remove</button>
        </div>
      </dialog>
    </div>
  );
}
