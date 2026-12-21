import { describe, expect, it } from 'vitest';
import { attendancePercent, LOW_ATTENDANCE_THRESHOLD } from 'portal-shared';

describe('attendancePercent', () => {
  it('returns null when no sessions have been held', () => {
    expect(attendancePercent(0, 0)).toBeNull();
  });

  it('returns 0 when no sessions were attended', () => {
    expect(attendancePercent(5, 0)).toBe(0);
  });

  it('returns 100 when every session was attended', () => {
    expect(attendancePercent(5, 5)).toBe(100);
    expect(attendancePercent(1, 1)).toBe(100);
  });

  it('returns exact percentages without rounding', () => {
    expect(attendancePercent(4, 3)).toBe(75);
    expect(attendancePercent(20, 13)).toBe(65);
  });

  it('rounds to the nearest whole number', () => {
    expect(attendancePercent(3, 2)).toBe(67);
  });

  it('rounds up from .5 and above', () => {
    expect(attendancePercent(8, 5)).toBe(63);
    expect(attendancePercent(40, 23)).toBe(58);
  });

  it('rounds down below .5', () => {
    expect(attendancePercent(3, 1)).toBe(33);
    expect(attendancePercent(200, 1)).toBe(1);
  });

  it('clamps to 100 when attended is larger than held', () => {
    expect(attendancePercent(3, 5)).toBe(100);
  });
});

describe('LOW_ATTENDANCE_THRESHOLD', () => {
  it('is 70', () => {
    expect(LOW_ATTENDANCE_THRESHOLD).toBe(70);
  });

  it('is compared with the rounded percentage, so 69.5% is not low', () => {
    expect(attendancePercent(200, 139)).toBe(70);
    expect(attendancePercent(200, 139)).toBeGreaterThanOrEqual(LOW_ATTENDANCE_THRESHOLD);
    expect(attendancePercent(200, 138)).toBeLessThan(LOW_ATTENDANCE_THRESHOLD);
  });
});
