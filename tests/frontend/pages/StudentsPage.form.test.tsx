import { screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { SECTIONS } from 'portal-shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StudentsPage from '../../../frontend/src/pages/StudentsPage';
import * as f from '../fixtures';
import { mockedApi, renderWithRouter, stubDialog } from '../helpers';

vi.mock('../../../frontend/src/api');

const student = f.makeStudent({
  id: 7,
  roll_number: '1001',
  name: 'Test Student 1',
  email: 'student1@example.com',
  section: SECTIONS[0],
});

let spies: ReturnType<typeof stubDialog>;

// The form dialog is the one that contains the "Add student" / "Edit student" title.
// Finding it by that title keeps it separate from the delete and bulk import dialogs.
const formDialog = () =>
  screen.getByText(/^(Add|Edit) student$/, { selector: 'h2' }).closest('dialog')!;

// The custom Select renders a button named by its label; its text is the selected value.
// Exact names: the roster filter is "Section", the form select is "Student section".
const filterSection = () => screen.getByRole('button', { name: 'Section' });
const formSection = () => within(formDialog()).getByRole('button', { name: 'Student section' });

const fields = {
  roll: () => within(formDialog()).getByPlaceholderText('Roll number'),
  name: () => within(formDialog()).getByPlaceholderText('Name'),
  email: () => within(formDialog()).getByPlaceholderText('Email (optional)'),
};

const exactly = (text: string) => new RegExp(`^${text}$`);

async function chooseSection(user: UserEvent, trigger: HTMLElement, section: string) {
  await user.click(trigger);
  await user.click(await screen.findByRole('option', { name: section }));
}

async function renderPage(students = [student]) {
  mockedApi.getStudents.mockResolvedValue(students);
  const view = renderWithRouter(<StudentsPage />);
  await screen.findByRole('heading', { name: `Roster (${SECTIONS[0]})` });
  await waitFor(() => expect(mockedApi.getStudents).toHaveBeenCalled());
  return view;
}

describe('StudentsPage add and edit form', () => {
  beforeEach(() => {
    spies = stubDialog();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it('opens Add with the title, empty fields and the page section selected', async () => {
    const { user } = await renderPage();

    await user.click(screen.getByRole('button', { name: 'Add student' }));

    expect(spies.showModal).toHaveBeenCalledOnce();
    expect(formDialog().open).toBe(true);
    expect(within(formDialog()).getByRole('heading', { name: 'Add student' })).toBeInTheDocument();
    expect(fields.roll()).toHaveValue('');
    expect(fields.name()).toHaveValue('');
    expect(fields.email()).toHaveValue('');
    expect(formSection()).toHaveTextContent(exactly(SECTIONS[0]));
    expect(within(formDialog()).getByRole('button', { name: 'Add' })).toBeInTheDocument();
  });

  it('opens Add with a different page section when the roster filter is changed', async () => {
    const { user } = await renderPage();

    await chooseSection(user, filterSection(), SECTIONS[1]);
    await waitFor(() => expect(mockedApi.getStudents).toHaveBeenLastCalledWith(SECTIONS[1]));
    await user.click(screen.getByRole('button', { name: 'Add student' }));

    expect(formSection()).toHaveTextContent(exactly(SECTIONS[1]));
  });

  it('adds a student, closes the dialog and reloads the roster', async () => {
    mockedApi.addStudent.mockResolvedValue(student);
    const { user } = await renderPage();
    const loadsBefore = mockedApi.getStudents.mock.calls.length;

    await user.click(screen.getByRole('button', { name: 'Add student' }));
    await user.type(fields.roll(), '1001');
    await user.type(fields.name(), 'Test Student 1');
    await user.type(fields.email(), 'student1@example.com');
    await user.click(within(formDialog()).getByRole('button', { name: 'Add' }));

    await waitFor(() =>
      expect(mockedApi.addStudent).toHaveBeenCalledWith({
        roll_number: '1001',
        name: 'Test Student 1',
        email: 'student1@example.com',
        section: SECTIONS[0],
      }),
    );
    expect(mockedApi.addStudent).toHaveBeenCalledOnce();
    expect(spies.close).toHaveBeenCalledOnce();
    expect(formDialog().open).toBe(false);
    await waitFor(() => expect(mockedApi.getStudents).toHaveBeenCalledTimes(loadsBefore + 1));
  });

  it('sends an empty email as an empty string', async () => {
    mockedApi.addStudent.mockResolvedValue(student);
    const { user } = await renderPage();

    await user.click(screen.getByRole('button', { name: 'Add student' }));
    await user.type(fields.roll(), '1001');
    await user.type(fields.name(), 'Test Student 1');
    await user.click(within(formDialog()).getByRole('button', { name: 'Add' }));

    await waitFor(() =>
      expect(mockedApi.addStudent).toHaveBeenCalledWith({
        roll_number: '1001',
        name: 'Test Student 1',
        email: '',
        section: SECTIONS[0],
      }),
    );
  });

  it('opens Edit with the title, filled fields and a Save button', async () => {
    const { user } = await renderPage();
    await screen.findByText('Test Student 1');

    await user.click(screen.getByRole('button', { name: 'Edit' }));

    expect(formDialog().open).toBe(true);
    expect(within(formDialog()).getByRole('heading', { name: 'Edit student' })).toBeInTheDocument();
    expect(fields.roll()).toHaveValue('1001');
    expect(fields.name()).toHaveValue('Test Student 1');
    expect(fields.email()).toHaveValue('student1@example.com');
    expect(formSection()).toHaveTextContent(exactly(SECTIONS[0]));
    expect(within(formDialog()).getByRole('button', { name: 'Save' })).toBeInTheDocument();
    expect(within(formDialog()).queryByRole('button', { name: 'Add' })).not.toBeInTheDocument();
  });

  it('shows an empty email field for a student with a null email', async () => {
    const { user } = await renderPage([f.makeStudent({ ...student, email: null })]);
    await screen.findByText('Test Student 1');

    await user.click(screen.getByRole('button', { name: 'Edit' }));

    expect(fields.email()).toHaveValue('');
  });

  it('saves an edit with the student id and the changed values', async () => {
    mockedApi.updateStudent.mockResolvedValue(student);
    const { user } = await renderPage();
    await screen.findByText('Test Student 1');

    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await user.clear(fields.name());
    await user.type(fields.name(), 'Test Student 2');
    await user.click(within(formDialog()).getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(mockedApi.updateStudent).toHaveBeenCalledWith(7, {
        roll_number: '1001',
        name: 'Test Student 2',
        email: 'student1@example.com',
        section: SECTIONS[0],
      }),
    );
    expect(mockedApi.addStudent).not.toHaveBeenCalled();
    expect(spies.close).toHaveBeenCalledOnce();
    expect(formDialog().open).toBe(false);
  });

  it('shows an empty Add form after an edit', async () => {
    const { user } = await renderPage();
    await screen.findByText('Test Student 1');

    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await user.click(within(formDialog()).getByRole('button', { name: 'Cancel' }));
    await user.click(screen.getByRole('button', { name: 'Add student' }));

    expect(within(formDialog()).getByRole('heading', { name: 'Add student' })).toBeInTheDocument();
    expect(fields.roll()).toHaveValue('');
    expect(fields.name()).toHaveValue('');
    expect(fields.email()).toHaveValue('');
    expect(formSection()).toHaveTextContent(exactly(SECTIONS[0]));
    expect(within(formDialog()).getByRole('button', { name: 'Add' })).toBeInTheDocument();
  });

  it('shows a rejected save inside the dialog, keeps it open, and clears the error on reopen', async () => {
    mockedApi.addStudent.mockRejectedValue(new Error('Roll number already exists'));
    const { user } = await renderPage();

    await user.click(screen.getByRole('button', { name: 'Add student' }));
    await user.type(fields.roll(), '1001');
    await user.type(fields.name(), 'Test Student 1');
    await user.click(within(formDialog()).getByRole('button', { name: 'Add' }));

    const error = await within(formDialog()).findByText('Roll number already exists');
    expect(error).toBeInTheDocument();
    expect(error).toHaveClass('error');
    expect(formDialog().open).toBe(true);
    expect(spies.close).not.toHaveBeenCalled();

    await user.click(within(formDialog()).getByRole('button', { name: 'Cancel' }));
    await user.click(screen.getByRole('button', { name: 'Add student' }));

    expect(screen.queryByText('Roll number already exists')).not.toBeInTheDocument();
  });

  it('closes on Cancel without calling any API method', async () => {
    const { user } = await renderPage();
    const loadsBefore = mockedApi.getStudents.mock.calls.length;

    await user.click(screen.getByRole('button', { name: 'Add student' }));
    await user.click(within(formDialog()).getByRole('button', { name: 'Cancel' }));

    expect(spies.close).toHaveBeenCalledOnce();
    expect(formDialog().open).toBe(false);
    expect(mockedApi.addStudent).not.toHaveBeenCalled();
    expect(mockedApi.updateStudent).not.toHaveBeenCalled();
    expect(mockedApi.getStudents).toHaveBeenCalledTimes(loadsBefore);
  });

  it('closes on a backdrop click but not on a click inside the form', async () => {
    const { user } = await renderPage();

    await user.click(screen.getByRole('button', { name: 'Add student' }));

    await user.click(within(formDialog()).getByRole('heading', { name: 'Add student' }));
    expect(formDialog().open).toBe(true);
    expect(spies.close).not.toHaveBeenCalled();

    await user.click(formDialog());
    expect(spies.close).toHaveBeenCalledOnce();
    expect(formDialog().open).toBe(false);
  });

  it('sends the section chosen in the Student section select', async () => {
    mockedApi.addStudent.mockResolvedValue(student);
    const { user } = await renderPage();

    await user.click(screen.getByRole('button', { name: 'Add student' }));
    await user.type(fields.roll(), '1001');
    await user.type(fields.name(), 'Test Student 1');
    await chooseSection(user, formSection(), SECTIONS[1]);
    expect(formSection()).toHaveTextContent(exactly(SECTIONS[1]));
    await user.click(within(formDialog()).getByRole('button', { name: 'Add' }));

    await waitFor(() =>
      expect(mockedApi.addStudent).toHaveBeenCalledWith(
        expect.objectContaining({ section: SECTIONS[1] }),
      ),
    );
    // the roster filter did not change
    expect(filterSection()).toHaveTextContent(exactly(SECTIONS[0]));
  });
});