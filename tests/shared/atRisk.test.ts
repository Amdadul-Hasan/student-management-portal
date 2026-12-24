import { describe, expect, it } from 'vitest';

import {
  AT_RISK_EXAM_PCT,
  AT_RISK_CHECKPOINT_PCT,
  LOW_ATTENDANCE_THRESHOLD,
  getAtRiskReasons,
} from 'portal-shared';

describe('getAtRiskReasons', () => {
  // Test case for low exam average
  it('returns low_exam when exam average is below the threshold', () => {
    const result = getAtRiskReasons({
      attendancePct: null,
      examAvgPct: AT_RISK_EXAM_PCT - 1,
      checkpointAvgPct: null,
    });

    expect(result).toEqual(['low_exam']);
  });

  // Test case for exam average exactly at the threshold
  it('does not return low_exam when exam average equals the threshold', () => {
    const result = getAtRiskReasons({
      attendancePct: null,
      examAvgPct: AT_RISK_EXAM_PCT,
      checkpointAvgPct: null,
    });

    expect(result).toEqual([]);
  });

  // Test case for decimal exam average below the threshold
  it('returns low_exam when exam average is a decimal below the threshold', () => {
    const result = getAtRiskReasons({
      attendancePct: null,
      examAvgPct: AT_RISK_EXAM_PCT - 0.5,
      checkpointAvgPct: null,
    });

    expect(result).toEqual(['low_exam']);
  });

  // Test case for low checkpoint average
  it('returns low_checkpoint when checkpoint average is below the threshold', () => {
    const result = getAtRiskReasons({
      attendancePct: null,
      examAvgPct: null,
      checkpointAvgPct: AT_RISK_CHECKPOINT_PCT - 1,
    });

    expect(result).toEqual(['low_checkpoint']);
  });

  // Test case for checkpoint average exactly at the threshold
  it('does not return low_checkpoint when checkpoint average equals the threshold', () => {
    const result = getAtRiskReasons({
      attendancePct: null,
      examAvgPct: null,
      checkpointAvgPct: AT_RISK_CHECKPOINT_PCT,
    });

    expect(result).toEqual([]);
  });

  // Test case when no data is available
  it('returns an empty array when all values are null', () => {
    const result = getAtRiskReasons({
      attendancePct: null,
      examAvgPct: null,
      checkpointAvgPct: null,
    });

    expect(result).toEqual([]);
  });

  // Test case when exam data is available but checkpoint data is missing
  it('checks exam average even when checkpoint average is null', () => {
    const result = getAtRiskReasons({
      attendancePct: null,
      examAvgPct: AT_RISK_EXAM_PCT - 1,
      checkpointAvgPct: null,
    });

    expect(result).toEqual(['low_exam']);
  });

  // Test case when both exam and checkpoint averages are below their thresholds
  it('returns both reasons when exam and checkpoint averages are low', () => {
    const result = getAtRiskReasons({
      attendancePct: null,
      examAvgPct: AT_RISK_EXAM_PCT - 1,
      checkpointAvgPct: AT_RISK_CHECKPOINT_PCT - 1,
    });

    expect(result).toEqual(['low_exam', 'low_checkpoint']);
  });

  // Test case when both exam and checkpoint averages are above their thresholds
  it('returns an empty array when both averages are above their thresholds', () => {
    const result = getAtRiskReasons({
      attendancePct: null,
      examAvgPct: AT_RISK_EXAM_PCT + 1,
      checkpointAvgPct: AT_RISK_CHECKPOINT_PCT + 1,
    });

    expect(result).toEqual([]);
  });

  it('returns low_attendance when attendance is below threshold', () => {
    expect(
      getAtRiskReasons({
        attendancePct: LOW_ATTENDANCE_THRESHOLD - 1,
        examAvgPct: null,
        checkpointAvgPct: null,
      }),
    ).toEqual(['low_attendance']);
  });

  it('does not return low_attendance when attendance equals threshold', () => {
    expect(
      getAtRiskReasons({
        attendancePct: LOW_ATTENDANCE_THRESHOLD,
        examAvgPct: null,
        checkpointAvgPct: null,
      }),
    ).toEqual([]);
  });

  it('does not return low_attendance when attendance is above threshold', () => {
    expect(
      getAtRiskReasons({
        attendancePct: LOW_ATTENDANCE_THRESHOLD + 1,
        examAvgPct: null,
        checkpointAvgPct: null,
      }),
    ).toEqual([]);
  });

  it('returns reasons in attendance, exam, checkpoint order', () => {
    expect(
      getAtRiskReasons({
        attendancePct: 60,
        examAvgPct: 30,
        checkpointAvgPct: 35,
      }),
    ).toEqual(['low_attendance', 'low_exam', 'low_checkpoint']);
  });
});
