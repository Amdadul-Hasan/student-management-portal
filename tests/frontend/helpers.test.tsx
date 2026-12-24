import { screen } from '@testing-library/react';
import { useParams } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../frontend/src/api';
import * as f from './fixtures';
import { mockedApi, renderWithRouter, stubDialog, stubLocation } from './helpers';

vi.mock('../../frontend/src/api');

it('shows the current path', () => {
  renderWithRouter(<p>hello</p>, { route: '/abc' });
  expect(screen.getByTestId('location')).toHaveTextContent('/abc');
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('can click under fake timers', async () => {
  const onClick = vi.fn();
  const { user } = renderWithRouter(<button onClick={onClick}>go</button>, { fakeTimers: true });
  await user.click(screen.getByRole('button'));
  expect(onClick).toHaveBeenCalled();
});

it('mockedApi is the mocked api', async () => {
  mockedApi.me.mockResolvedValue({ role: 'admin', user_id: null });
  await expect(api.me()).resolves.toEqual({ role: 'admin', user_id: null });
});

it('stubDialog opens and closes a dialog', () => {
  const spies = stubDialog();
  const dialog = document.createElement('dialog');
  dialog.showModal();
  expect(dialog.open).toBe(true);
  dialog.close();
  expect(dialog.open).toBe(false);
  expect(spies.showModal).toHaveBeenCalledOnce();
  expect(spies.close).toHaveBeenCalledOnce();
});

function Token() {
  return <p>token: {useParams().token}</p>;
}

it('passes route params', () => {
  renderWithRouter(<Token />, { route: '/exam/abc', path: '/exam/:token' });
  expect(screen.getByText('token: abc')).toBeInTheDocument();
});

const originalLocation = window.location;

it('stubLocation gives a writable href', () => {
  const location = stubLocation();
  window.location.href = '/login';
  expect(location.href).toBe('/login');
});

it('stubLocation restores window.location', () => {
  expect(window.location).toBe(originalLocation);
});

it.each([
  [f.makeStudent, { id: 9 }],
  [f.makeSession, { id: 9 }],
  [f.makeDashboardRow, { name: 'Other' }],
  [f.makeExamListItem, { id: 9 }],
  [f.makeExamPublic, { title: 'Other' }],
  [f.makeExamSubmissionRow, { score: 9 }],
  [f.makeActiveAttendance, { max_marks: 9 }],
  [f.makeInactiveAttendance, { active: false }],
] as [(o?: object) => object, object][])('%o applies overrides', (make, override) => {
  expect(make(override)).toEqual({ ...make(), ...override });
});