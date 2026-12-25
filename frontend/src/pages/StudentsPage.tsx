import React, { useEffect, useRef, useState, type FormEvent } from 'react';
import { SECTIONS, type Section, type Student, type StudentInput } from 'portal-shared';
import { api } from '../api';
import Select from '../components/Select';

const SECTION_OPTIONS = SECTIONS.map((s) => ({ value: s, label: s }));

export default function StudentsPage() {
  const [section, setSection] = useState<Section>(SECTIONS[0]);
  const [students, setStudents] = useState<Student[]>([]);
  const [rollNumber, setRollNumber] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formSection, setFormSection] = useState<Section>(SECTIONS[0]);
  const [query, setQuery] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [error, setError] = useState('');
  const addRef = useRef<HTMLDialogElement>(null);
  const bulkRef = useRef<HTMLDialogElement>(null);
  const deleteRef = useRef<HTMLDialogElement>(null);
  const enrollRef = useRef<HTMLDialogElement>(null);
  const [toDelete, setToDelete] = useState<Student | null>(null);
  const [enrollRoll, setEnrollRoll] = useState('');
  const [enrollSection, setEnrollSection] = useState<Section>(SECTIONS[0]);

  function load() {
    api.getStudents(section).then(setStudents).catch((err: Error) => setError(err.message));
  }

  useEffect(load, [section]);

  function openForm(student?: Student) {
    setError('');
    setEditingId(student ? student.id : null);
    setFormSection(student ? student.section : section);
    setRollNumber(student ? student.roll_number : '');
    setName(student ? student.name : '');
    setEmail(student?.email || '');
    addRef.current?.showModal();
  }

  async function saveStudent(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      if (editingId) await api.updateStudent(editingId, { roll_number: rollNumber, name, email, section: formSection });
      else await api.addStudent({ roll_number: rollNumber, name, email, section: formSection });
      addRef.current?.close();
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setError('');
    try {
      await api.deleteStudent(toDelete.id);
      deleteRef.current?.close();
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

    function openEnroll() {
    setError('');
    setEnrollRoll('');
    setEnrollSection(section);
    enrollRef.current?.showModal();
  }

  async function enrollExisting(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await api.enrollStudent({ roll_number: enrollRoll, section: enrollSection });
      enrollRef.current?.close();
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function addBulk(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const list: StudentInput[] = bulkText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((line) => {
          const [roll_number, sec, email, ...name] = line.split(',').map((p) => p.trim());
          return { roll_number, name: name.join(', '), email, section: (sec || '').toUpperCase() as Section }; // invalid sections are rejected by the backend
        });
      await api.bulkAddStudents(list);
      setBulkText('');
      bulkRef.current?.close();
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const shown = students.filter((s) => s.roll_number.includes(query.trim()));

  return (
    <div className="page">
      <h1>Students</h1>
      <Select value={section} onChange={setSection} options={SECTION_OPTIONS} label="Section" />

      <div className="toolbar">
        <input placeholder="Search by roll number" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button className="spacer" onClick={() => openForm()}>Add student</button>
        <button className="btn-ghost" onClick={() => { setError(''); bulkRef.current?.showModal(); }}>Bulk import</button>
        <button className="btn-ghost" onClick={openEnroll}>Enroll existing student</button>
      </div>
      {error && <p className="error">{error}</p>}

      <dialog ref={addRef} className="modal" onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
        <form onSubmit={saveStudent}>
          <h2>{editingId ? 'Edit student' : 'Add student'}</h2>
          <input placeholder="Roll number" value={rollNumber} onChange={(e) => setRollNumber(e.target.value)} />
          <input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
          <input type="email" placeholder="Email (optional)" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Select value={formSection} onChange={setFormSection} options={SECTION_OPTIONS} label="Student section" />
          {error && <p className="error">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="btn-ghost" onClick={() => addRef.current?.close()}>Cancel</button>
            <button type="submit">{editingId ? 'Save' : 'Add'}</button>
          </div>
        </form>
      </dialog>

      <dialog ref={deleteRef} className="modal" onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
        <h2>Remove student from roster</h2>
        <p>Remove {toDelete?.roll_number} {toDelete?.name} from the {section} roster this semester? Their attendance and exam records are kept, and they can be enrolled again later.</p>        {error && <p className="error">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="btn-ghost" onClick={() => deleteRef.current?.close()}>Cancel</button>
          <button type="button" onClick={confirmDelete}>Delete</button>
        </div>
      </dialog>

            <dialog ref={enrollRef} className="modal" onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
        <form onSubmit={enrollExisting}>
          <h2>Enroll existing student</h2>
          <p className="meta">For a student already in the system (e.g. from a previous semester) who isn't enrolled this semester yet.</p>
          <input placeholder="Roll number" value={enrollRoll} onChange={(e) => setEnrollRoll(e.target.value)} />
          <Select value={enrollSection} onChange={setEnrollSection} options={SECTION_OPTIONS} label="Section" />
          {error && <p className="error">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="btn-ghost" onClick={() => enrollRef.current?.close()}>Cancel</button>
            <button type="submit">Enroll</button>
          </div>
        </form>
      </dialog>

      <dialog ref={bulkRef} className="modal" onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
        <form onSubmit={addBulk}>
          <h2>Bulk import</h2>
          <p className="meta">One per line: roll, section, email, name (email may be left empty)</p>
          <textarea rows={6} value={bulkText} onChange={(e) => setBulkText(e.target.value)} placeholder={'21,A1,jane@example.com,Jane Doe\n22,B2,,John Smith'} />
          {error && <p className="error">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="btn-ghost" onClick={() => bulkRef.current?.close()}>Cancel</button>
            <button type="submit">Import</button>
          </div>
        </form>
      </dialog>

      <div className="card">
      <h2>Roster ({section})</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Roll</th><th>Email</th><th>Name</th><th></th></tr>
          </thead>
          <tbody>
            {shown.map((s) => (
              <tr key={s.id}>
                <td>{s.roll_number}</td>
                <td>{s.email || '—'}</td>
                <td>{s.name}</td>
                <td className="actions"><button className="btn-ghost" onClick={() => openForm(s)}>Edit</button>
                  <button className="btn-ghost" onClick={() => { setError(''); setToDelete(s); deleteRef.current?.showModal(); }}>Delete</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!shown.length && <p className="empty">No students found.</p>}
      </div>
    </div>
  );
}
