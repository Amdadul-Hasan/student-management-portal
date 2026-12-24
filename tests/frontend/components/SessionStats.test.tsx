import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SessionStats, { fmtDuration, parseUtc } from '../../../frontend/src/components/SessionStats';

// Returns the number or time shown above a label such as "Present".
const valueOf = (label: string) => screen.getByText(label).previousElementSibling?.textContent;

// Moves the fake clock forward and lets React update the screen.
const tick = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

describe('parseUtc', () => {
  it('reads a database timestamp as UTC', () => {
    expect(parseUtc('2026-12-05 09:30:00').toISOString()).toBe('2026-12-05T09:30:00.000Z');
  });
});

describe('fmtDuration', () => {
  it.each([
    [0, '00:00'],
    [999, '00:00'],
    [59000, '00:59'],
    [61000, '01:01'],
    [3599000, '59:59'],
    [3600000, '1:00:00'],
    [3661000, '1:01:01'],
    [-5000, '00:00'],
  ])('formats %i ms as %s', (ms, expected) => {
    expect(fmtDuration(ms)).toBe(expected);
  });
});

describe('SessionStats', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-05T09:30:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const renderStats = (startedAt: string, expiresAt: string | null) =>
    render(<SessionStats startedAt={startedAt} expiresAt={expiresAt} present={12} total={30} />);

  it('counts down to the expiry time', () => {
    renderStats('2026-12-05 09:00:00', '2026-12-05 09:31:30');
    expect(valueOf('Time left')).toBe('01:30');
    tick(1000);
    expect(valueOf('Time left')).toBe('01:29');
  });

  it('counts up when there is no expiry', () => {
    renderStats('2026-12-05 09:28:55', null);
    expect(valueOf('Elapsed')).toBe('01:05');
    tick(1000);
    expect(valueOf('Elapsed')).toBe('01:06');
    tick(1000);
    expect(valueOf('Elapsed')).toBe('01:07');
  });

  it('stays at 00:00 after the expiry has passed', () => {
    renderStats('2026-12-05 09:00:00', '2026-12-05 09:30:02');
    tick(5000);
    expect(valueOf('Time left')).toBe('00:00');
  });

  it('shows the present and absent counts', () => {
    renderStats('2026-12-05 09:00:00', null);
    expect(valueOf('Present')).toBe('12');
    expect(valueOf('Absent')).toBe('18');
  });

  it('clears the interval on unmount', () => {
    const { unmount } = renderStats('2026-12-05 09:00:00', null);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
