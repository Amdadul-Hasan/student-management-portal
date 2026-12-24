import { describe, expect, it } from 'vitest';
import { checkLateness } from '../../shared/src/util/late-policy';

describe('checkLateness', () => {
  const dueAt = '2026-12-20T12:00:00.000Z';

  it('allows on-time submissions with no penalty', () => {
    expect(checkLateness(dueAt, '2026-12-20T12:00:00.000Z', {
      late_penalty_percent_per_day: 10,
      hard_cutoff_at: null,
    })).toEqual({ allowed: true, penalty_percent: 0 });
  });

  it('counts one minute late as one started day', () => {
    expect(checkLateness(dueAt, '2026-12-20T12:01:00.000Z', {
      late_penalty_percent_per_day: 10,
      hard_cutoff_at: null,
    })).toEqual({ allowed: true, penalty_percent: 10 });
  });

  it('counts two late days and caps the penalty at 100', () => {
    expect(checkLateness(dueAt, '2026-12-22T12:01:00.000Z', {
      late_penalty_percent_per_day: 60,
      hard_cutoff_at: null,
    })).toEqual({ allowed: true, penalty_percent: 100 });
  });

  it('closes after the hard cutoff but allows exactly at it', () => {
    const policy = {
      late_penalty_percent_per_day: 10,
      hard_cutoff_at: '2026-12-21T12:00:00.000Z',
    };

    expect(checkLateness(dueAt, '2026-12-21T12:00:00.000Z', policy).allowed).toBe(true);
    expect(checkLateness(dueAt, '2026-12-21T12:00:01.000Z', policy).allowed).toBe(false);
  });
});
