import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import type { ExamPublic } from 'portal-shared';

vi.mock('../../../frontend/src/api');

import { mockedApi, renderWithRouter } from '../helpers';
import ExamPage from '../../../frontend/src/pages/ExamPage';
import { makeExamPublic } from '../fixtures';

const token = 'test-token';
const roll = '1001';
const storageValues = new Map<string, string>();
const memoryLocalStorage: Storage = {
  get length() {
    return storageValues.size;
  },
  clear: () => storageValues.clear(),
  getItem: (key) => storageValues.get(key) ?? null,
  key: (index) => Array.from(storageValues.keys())[index] ?? null,
  removeItem: (key) => storageValues.delete(key),
  setItem: (key, value) => storageValues.set(key, String(value)),
};

Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: memoryLocalStorage,
});

function renderExam() {
  return renderWithRouter(<ExamPage />, {
    route: `/exam/${token}`,
    path: '/exam/:token',
    fakeTimers: true,
  });
}

async function startExam(remainingSeconds: number | null, studentRoll = roll) {
  mockedApi.startExam.mockResolvedValueOnce({ remaining_seconds: remainingSeconds });
  const view = renderExam();

  await screen.findByRole('button', { name: 'Start' });
  await view.user.type(screen.getByPlaceholderText('Roll number'), studentRoll);
  await view.user.click(screen.getByRole('button', { name: 'Start' }));
  await screen.findByRole('timer');

  return view;
}

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date('2026-12-24T12:00:00.000Z'));

  mockedApi.getExamPublic.mockResolvedValue(makeExamPublic());
  mockedApi.submitExam.mockResolvedValue({ score: 1, max_score: 1 });
});

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});

describe('ExamPage timer and autosave', () => {
  it('counts down from 90 seconds and updates after one second', async () => {
    await startExam(90);

    const timer = screen.getByRole('timer');
    expect(within(timer).getByText('01:30')).toBeInTheDocument();
    expect(within(timer).getByText('Time left')).toBeInTheDocument();

    await vi.advanceTimersByTimeAsync(1000);

    expect(within(timer).getByText('01:29')).toBeInTheDocument();
  });

  it('counts elapsed time up when there is no deadline', async () => {
    await startExam(null);

    const timer = screen.getByRole('timer');
    expect(within(timer).getByText('00:00')).toBeInTheDocument();
    expect(within(timer).getByText('Elapsed')).toBeInTheDocument();

    await vi.advanceTimersByTimeAsync(1000);

    expect(within(timer).getByText('00:01')).toBeInTheDocument();
  });

  it('disables the exam and submits once at time up with the latest answer', async () => {
    mockedApi.submitExam.mockImplementationOnce(() => new Promise(() => {}));
    const view = await startExam(3);

    await vi.advanceTimersByTimeAsync(2000);
    await view.user.click(screen.getByRole('radio', { name: 'Yes' }));

    await vi.advanceTimersByTimeAsync(1000);

    const timer = screen.getByRole('timer');
    expect(within(timer).getByText('Time is up, submitting...')).toBeInTheDocument();
    expect(screen.getAllByRole('radio').every((radio) => radio.hasAttribute('disabled'))).toBe(true);
    expect(screen.getByRole('button', { name: 'Submit Exam' })).toBeDisabled();
    expect(mockedApi.submitExam).toHaveBeenCalledTimes(1);
    expect(mockedApi.submitExam).toHaveBeenCalledWith(token, roll, [0]);
  });

  it('shows the score after a successful automatic submit and does not submit again', async () => {
    await startExam(2);

    await vi.advanceTimersByTimeAsync(2000);
    await screen.findByText('Your score: 1 / 1');

    await vi.advanceTimersByTimeAsync(5000);

    expect(mockedApi.submitExam).toHaveBeenCalledTimes(1);
  });

  it('shows an automatic submit error and never retries within the timer', async () => {
    mockedApi.submitExam.mockRejectedValueOnce(new Error('Submit failed'));
    await startExam(2);

    await vi.advanceTimersByTimeAsync(2000);
    await screen.findByText('Submit failed');

    await vi.advanceTimersByTimeAsync(5000);

    expect(mockedApi.submitExam).toHaveBeenCalledTimes(1);
  });

  it('writes selected answers to the roll-specific localStorage key', async () => {
    const view = await startExam(90);

    await view.user.click(screen.getByRole('radio', { name: 'Yes' }));

    expect(localStorage.getItem(`exam-answers:${token}:${roll}`)).toBe('[0]');
  });

  it('restores earlier answers after unmount and remount for the same roll', async () => {
    const first = await startExam(90);
    await first.user.click(screen.getByRole('radio', { name: 'Yes' }));
    first.unmount();

    await startExam(90);

    expect(screen.getByRole('radio', { name: 'Yes' })).toBeChecked();
  });

  it('does not restore answers for a different roll number', async () => {
    const first = await startExam(90);
    await first.user.click(screen.getByRole('radio', { name: 'Yes' }));
    first.unmount();

    await startExam(90, '1002');

    expect(screen.getAllByRole('radio').every((radio) => !(radio as HTMLInputElement).checked)).toBe(true);
  });

  it('ignores saved arrays with the wrong length', async () => {
    const exam: ExamPublic = makeExamPublic({
      questions: [
        { type: 'single', question: 'One?', options: ['A', 'B'], marks: 1 },
        { type: 'single', question: 'Two?', options: ['C', 'D'], marks: 1 },
      ],
    });
    mockedApi.getExamPublic.mockResolvedValue(exam);
    localStorage.setItem(`exam-answers:${token}:${roll}`, '[0]');

    await startExam(90);

    expect(screen.getAllByRole('radio').every((radio) => !(radio as HTMLInputElement).checked)).toBe(true);
  });

  it('ignores saved text that is not valid JSON', async () => {
    localStorage.setItem(`exam-answers:${token}:${roll}`, '{invalid');

    await startExam(90);

    expect(screen.getAllByRole('radio').every((radio) => !(radio as HTMLInputElement).checked)).toBe(true);
  });

  it('ignores invalid values inside a saved array', async () => {
    localStorage.setItem(`exam-answers:${token}:${roll}`, '[99]');

    await startExam(90);

    expect(screen.getAllByRole('radio').every((radio) => !(radio as HTMLInputElement).checked)).toBe(true);
  });

  it('removes the autosave key after a successful submit', async () => {
    const view = await startExam(90);
    await view.user.click(screen.getByRole('radio', { name: 'Yes' }));

    await view.user.click(screen.getByRole('button', { name: 'Submit Exam' }));
    await screen.findByText('Your score: 1 / 1');

    expect(localStorage.getItem(`exam-answers:${token}:${roll}`)).toBeNull();
  });

  it('leaves no timers after the result is shown', async () => {
    await startExam(2);

    await vi.advanceTimersByTimeAsync(2000);
    await screen.findByText('Your score: 1 / 1');

    expect(vi.getTimerCount()).toBe(0);
  });
});
