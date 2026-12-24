import { LOW_ATTENDANCE_THRESHOLD } from './attendance';

// Possible reasons for being at risk of failing the course
export type AtRiskReason =
  | 'low_attendance'
  | 'low_exam'
  | 'low_checkpoint';

// Placeholder thresholds for exam and checkpoint risk
export const AT_RISK_EXAM_PCT = 40;
export const AT_RISK_CHECKPOINT_PCT = 40;

export interface AtRiskInput {
  attendancePct: number | null;
  examAvgPct: number | null;
  checkpointAvgPct: number | null;
}

export function getAtRiskReasons(input: AtRiskInput): AtRiskReason[] {
  const reasons: AtRiskReason[] = [];

  if (
    input.attendancePct !== null &&
    input.attendancePct < LOW_ATTENDANCE_THRESHOLD
  ) {
    reasons.push('low_attendance');
  }

  if (
    input.examAvgPct !== null &&
    input.examAvgPct < AT_RISK_EXAM_PCT
  ) {
    reasons.push('low_exam');
  }

  if (
    input.checkpointAvgPct !== null &&
    input.checkpointAvgPct < AT_RISK_CHECKPOINT_PCT
  ) {
    reasons.push('low_checkpoint');
  }

  return reasons;
}
