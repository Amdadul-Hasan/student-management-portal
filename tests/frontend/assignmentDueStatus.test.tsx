import { describe, it, expect } from 'vitest';

import { getAssignmentDueStatus } from '../../frontend/src/assignmentDueStatus';

describe('getAssignmentDueStatus', () => {

 
  const now = Date.parse('2026-12-24T12:00:00.000Z');

  it('returns Overdue when the deadline has passed', () => {
    const dueAt = '2026-12-24T11:00:00.000Z';

    expect(
      getAssignmentDueStatus(dueAt, false, now)
    ).toBe('Overdue');
  });

  it('returns Due soon when the deadline is within 48 hours', () => {
    const dueAt = '2026-12-25T12:00:00.000Z';

    expect(
      getAssignmentDueStatus(dueAt, false, now)
    ).toBe('Due soon');
  });

  it('returns Due soon when exactly 48 hours remain', () => {
    const dueAt = '2026-12-26T12:00:00.000Z';

    expect(
      getAssignmentDueStatus(dueAt, false, now)
    ).toBe('Due soon');
  });

  it('returns null when more than 48 hours remain', () => {
    const dueAt = '2026-12-26T13:00:00.000Z';

    expect(
      getAssignmentDueStatus(dueAt, false, now)
    ).toBeNull();
  });

  it('returns null when the assignment is already submitted', () => {
    const dueAt = '2026-12-24T11:00:00.000Z';

    expect(
      getAssignmentDueStatus(dueAt, true, now)
    ).toBeNull();
  });

  it('returns null when the deadline is invalid', () => {
    expect(
      getAssignmentDueStatus('invalid-date', false, now)
    ).toBeNull();
  });

  it('returns Due soon when the deadline is exactly now', () => {
    const dueAt = '2026-12-24T12:00:00.000Z';

    expect(
      getAssignmentDueStatus(dueAt, false, now)
    ).toBe('Due soon');
  });

});